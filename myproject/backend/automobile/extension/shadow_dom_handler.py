from __future__ import annotations

from playwright.async_api import Page


async def shadow_query_all(page: Page, selector: str) -> list[dict]:
    return await page.evaluate(
        """
        (selector) => {
          const matches = [];
          const visit = (root) => {
            if (!root || !root.querySelectorAll) return;
            root.querySelectorAll(selector).forEach((el) => {
              matches.push({
                tag: el.tagName ? el.tagName.toLowerCase() : '',
                id: el.id || '',
                name: el.getAttribute ? (el.getAttribute('name') || '') : '',
                text: (el.innerText || el.textContent || '').trim(),
              });
            });
            root.querySelectorAll('*').forEach((el) => {
              if (el.shadowRoot) visit(el.shadowRoot);
            });
          };
          visit(document);
          return matches;
        }
        """,
        selector,
    )

