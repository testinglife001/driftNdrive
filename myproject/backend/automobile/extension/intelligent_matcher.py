from __future__ import annotations

from collections import Counter
from dataclasses import dataclass
from difflib import SequenceMatcher
from math import sqrt
from typing import Any

from .helpers import compact_text, normalize_text

try:
    from fuzzywuzzy import fuzz
except Exception:  # pragma: no cover
    fuzz = None


@dataclass(slots=True)
class MatchResult:
    selector: str
    score: float
    frame_index: int = 0
    candidate: dict[str, Any] | None = None
    field_name: str | None = None


def _tokenize(value: str) -> list[str]:
    return [token for token in compact_text(value).split() if token]


def cosine_similarity(a: str, b: str) -> float:
    a_tokens = _tokenize(a)
    b_tokens = _tokenize(b)
    if not a_tokens or not b_tokens:
        return 0.0
    vec_a = Counter(a_tokens)
    vec_b = Counter(b_tokens)
    intersection = sum(vec_a[token] * vec_b[token] for token in vec_a.keys() & vec_b.keys())
    magnitude_a = sqrt(sum(count * count for count in vec_a.values()))
    magnitude_b = sqrt(sum(count * count for count in vec_b.values()))
    if not magnitude_a or not magnitude_b:
        return 0.0
    return intersection / (magnitude_a * magnitude_b)


def similarity(a: str, b: str) -> float:
    a_norm = normalize_text(a)
    b_norm = normalize_text(b)
    if not a_norm or not b_norm:
        return 0.0
    if fuzz:
        return float(fuzz.token_set_ratio(a_norm, b_norm))
    return SequenceMatcher(None, a_norm, b_norm).ratio() * 100.0


def score_candidate(spec, candidate: dict[str, Any]) -> float:
    parts = [
        candidate.get("label", ""),
        candidate.get("placeholder", ""),
        candidate.get("name", ""),
        candidate.get("id", ""),
        candidate.get("aria_label", ""),
        candidate.get("text", ""),
        candidate.get("nearby_text", ""),
        candidate.get("bs4_label", ""),
        candidate.get("bs4_hint", ""),
        candidate.get("role", ""),
        candidate.get("kind", ""),
    ]
    candidate_text = " ".join(parts)
    base = max(
        similarity(spec.label, candidate_text),
        max((similarity(s, candidate_text) for s in spec.synonyms), default=0.0),
    )
    base += cosine_similarity(spec.label, candidate_text) * 20.0
    for synonym in spec.synonyms:
        base += cosine_similarity(synonym, candidate_text) * 8.0
    compact = compact_text(candidate_text)
    if compact:
        for token in [spec.label, *spec.synonyms]:
            token_compact = compact_text(token)
            if token_compact and token_compact in compact:
                base += 15
                break
    if candidate.get("kind") == spec.kind:
        base += 10
    if candidate.get("visible"):
        base += 5
    if candidate.get("tag") in {"input", "select", "textarea", "div"}:
        base += 3
    if candidate.get("kind") == "file" and spec.kind == "files":
        base += 20
    return min(base, 100.0)


def best_match(spec, candidates: list[dict[str, Any]]) -> MatchResult | None:
    if not candidates:
        return None
    ranked = sorted(
        (
            MatchResult(
                selector=candidate.get("selector", ""),
                score=score_candidate(spec, candidate),
                frame_index=int(candidate.get("frame_index", 0) or 0),
                candidate=candidate,
                field_name=spec.key,
            )
            for candidate in candidates
            if candidate.get("selector")
        ),
        key=lambda item: item.score,
        reverse=True,
    )
    if not ranked or ranked[0].score < 28:
        return None
    return ranked[0]

