from __future__ import annotations

from dataclasses import dataclass
from typing import Any

from playwright.async_api import Frame, Locator, Page

from .field_sequence import FieldSpec
from .intelligent_matcher import MatchResult, best_match

try:
    from bs4 import BeautifulSoup
except Exception:  # pragma: no cover
    BeautifulSoup = None


@dataclass
class DetectedField:
    name: str | None
    locator: Locator | None
    kind: str
    confidence: float
    evidence: str
    frame_url: str | None = None


JS_SCAN = r"""
(frameIndex) => {
  const candidates = [];

  const isVisible = (el) => {
    const rect = el.getBoundingClientRect();
    const style = window.getComputedStyle(el);
    return rect.width > 0 && rect.height > 0 && style.visibility !== 'hidden' && style.display !== 'none';
  };

  const selectorFor = (el) => {
    const tag = el.tagName.toLowerCase();
    if (el.id) return `#${CSS.escape(el.id)}`;
    if (el.getAttribute('data-automation-field')) return `[data-automation-field="${el.getAttribute('data-automation-field')}"]`;
    if (el.getAttribute('data-automation-file')) return `[data-automation-file="${el.getAttribute('data-automation-file')}"]`;
    if (el.name) return `${tag}[name="${String(el.name).replace(/"/g, '\\"')}"]`;
    if (el.getAttribute('placeholder')) return `${tag}[placeholder*="${String(el.getAttribute('placeholder')).slice(0, 40).replace(/"/g, '\\"')}"]`;
    if (el.getAttribute('aria-label')) return `${tag}[aria-label*="${String(el.getAttribute('aria-label')).slice(0, 40).replace(/"/g, '\\"')}"]`;
    if (el.getAttribute('role')) return `${tag}[role="${String(el.getAttribute('role')).replace(/"/g, '\\"')}"]`;
    if (el.type) return `${tag}[type="${String(el.type).replace(/"/g, '\\"')}"]`;
    return tag;
  };

  const labelText = (el) => {
    const labels = [];
    if (el.labels) {
      for (const lbl of Array.from(el.labels)) labels.push((lbl.innerText || lbl.textContent || '').trim());
    }
    const forId = el.id ? document.querySelector(`label[for="${CSS.escape(el.id)}"]`) : null;
    if (forId) labels.push((forId.innerText || forId.textContent || '').trim());
    const parentLabel = el.closest('label');
    if (parentLabel) labels.push((parentLabel.innerText || parentLabel.textContent || '').trim());
    return labels.filter(Boolean).join(' ');
  };

  const nearbyText = (el) => {
    const parts = [];
    const parent = el.parentElement;
    if (parent) {
      parts.push((parent.innerText || parent.textContent || '').trim());
    }
    const grand = parent ? parent.parentElement : null;
    if (grand) {
      parts.push((grand.innerText || grand.textContent || '').trim());
    }
    return parts.join(' ').slice(0, 400);
  };

  const push = (el) => {
    const tag = el.tagName.toLowerCase();
    const type = (el.getAttribute('type') || '').toLowerCase();
    const role = (el.getAttribute('role') || '').toLowerCase();
    const candidate = {
      frame_index: frameIndex,
      tag,
      type,
      role,
      selector: selectorFor(el),
      id: el.id || '',
      name: el.getAttribute('name') || '',
      placeholder: el.getAttribute('placeholder') || '',
      aria_label: el.getAttribute('aria-label') || '',
      text: (el.innerText || el.textContent || '').trim(),
      nearby_text: nearbyText(el),
      label: labelText(el),
      visible: isVisible(el),
      kind: el.isContentEditable ? 'contenteditable' : (tag === 'select' ? 'select' : type === 'file' ? 'file' : type === 'radio' ? 'radio' : type === 'checkbox' ? 'checkbox' : tag === 'textarea' ? 'textarea' : tag),
      options: tag === 'select' ? Array.from(el.options || []).map(o => o.textContent.trim()) : [],
    };
    candidates.push(candidate);
  };

  const visit = (root) => {
    const elements = root.querySelectorAll ? root.querySelectorAll('input, textarea, select, div, span, button, [contenteditable="true"], [role="combobox"], [role="textbox"], [aria-haspopup="listbox"]') : [];
    for (const el of Array.from(elements)) {
      push(el);
      if (el.shadowRoot) visit(el.shadowRoot);
    }
  };

  visit(document);
  return candidates;
}
"""


async def _soup_hints(page: Page) -> dict[str, str]:
    if BeautifulSoup is None:
        return {}
    try:
        html = await page.content()
        soup = BeautifulSoup(html, "html.parser")
        hints: dict[str, str] = {}
        for label in soup.find_all("label"):
            text = label.get_text(" ", strip=True)
            if label.get("for"):
                hints[str(label.get("for"))] = text
        return hints
    except Exception:
        return {}


async def scan_candidates(page: Page) -> list[dict[str, Any]]:
    results: list[dict[str, Any]] = []
    for index, frame in enumerate(page.frames):
        try:
            frame_results = await frame.evaluate(JS_SCAN, index)
            if isinstance(frame_results, list):
                results.extend(frame_results)
        except Exception:
            continue

    hints = await _soup_hints(page)
    for candidate in results:
        hint = hints.get(candidate.get("id", ""), "")
        if hint:
            candidate["bs4_label"] = hint
        candidate["bs4_hint"] = candidate.get("bs4_label", "") or candidate.get("label", "")
    return results


class DOMDetector:
    def __init__(self, page: Page):
        self.page = page

    async def _locator_from_candidate(self, candidate: dict[str, Any]) -> Locator | None:
        try:
            frame_index = int(candidate.get("frame_index", 0) or 0)
            frame: Frame = self.page.frames[frame_index] if 0 <= frame_index < len(self.page.frames) else self.page.main_frame
            return frame.locator(candidate["selector"]).first
        except Exception:
            return None

    async def find_field(self, field_name: str, spec: FieldSpec | None = None) -> DetectedField:
        candidates = await scan_candidates(self.page)
        if spec is None:
            raise ValueError("Field spec is required for matching.")
        match: MatchResult | None = best_match(spec, candidates)
        if not match:
            return DetectedField(name=None, locator=None, kind="unknown", confidence=0.0, evidence="not_found")
        locator = await self._locator_from_candidate(match.candidate or {})
        return DetectedField(
            name=field_name,
            locator=locator,
            kind=(match.candidate or {}).get("kind", "unknown"),
            confidence=match.score / 100.0,
            evidence=match.candidate.get("label", "") if match.candidate else "",
            frame_url=(self.page.frames[match.frame_index].url if 0 <= match.frame_index < len(self.page.frames) else self.page.url),
        )

    async def find_upload_input(self) -> DetectedField:
        selectors = [
            'input[type="file"]',
            'input[accept*="image" i]',
            'input[accept*="jpeg" i]',
            'input[accept*="png" i]',
        ]
        for frame_index, frame in enumerate(self.page.frames):
            for selector in selectors:
                locator = frame.locator(selector)
                try:
                    if await locator.count() > 0:
                        return DetectedField(
                            name="photos",
                            locator=locator.first,
                            kind="file",
                            confidence=1.0,
                            evidence=selector,
                            frame_url=frame.url,
                        )
                except Exception:
                    continue
        return DetectedField(name=None, locator=None, kind="file", confidence=0.0, evidence="not_found")
