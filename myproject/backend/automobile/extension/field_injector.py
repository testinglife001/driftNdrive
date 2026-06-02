from __future__ import annotations

from playwright.async_api import Page


async def inject_text_field(page: Page, field_name: str, label: str, value: str = "") -> str:
    await page.evaluate(
        """
        ({fieldName, labelText, initialValue}) => {
          const host = document.querySelector('form') || document.body;
          let wrapper = document.querySelector(`[data-automation-wrapper="${fieldName}"]`);
          if (!wrapper) {
            wrapper = document.createElement('div');
            wrapper.setAttribute('data-automation-wrapper', fieldName);
            wrapper.style.position = 'relative';
            wrapper.style.zIndex = '999999';
            wrapper.style.margin = '12px 0';
            wrapper.style.padding = '8px';
            wrapper.style.border = '1px dashed #999';
            wrapper.style.background = 'rgba(255,255,255,0.96)';
            const title = document.createElement('label');
            title.textContent = labelText;
            title.style.display = 'block';
            title.style.fontSize = '12px';
            title.style.fontWeight = '600';
            title.style.marginBottom = '4px';
            const input = document.createElement('input');
            input.type = 'text';
            input.setAttribute('data-automation-field', fieldName);
            input.name = fieldName;
            input.placeholder = labelText;
            input.style.width = '100%';
            input.style.minHeight = '40px';
            input.style.padding = '10px';
            input.style.border = '1px solid #666';
            input.value = initialValue || '';
            wrapper.appendChild(title);
            wrapper.appendChild(input);
            host.prepend(wrapper);
          }
        }
        """,
        {"fieldName": field_name, "labelText": label, "initialValue": value},
    )
    return f'[data-automation-field="{field_name}"]'


async def inject_select_field(page: Page, field_name: str, label: str, options: list[str]) -> str:
    await page.evaluate(
        """
        ({fieldName, labelText, options}) => {
          const host = document.querySelector('form') || document.body;
          let wrapper = document.querySelector(`[data-automation-wrapper="${fieldName}"]`);
          if (!wrapper) {
            wrapper = document.createElement('div');
            wrapper.setAttribute('data-automation-wrapper', fieldName);
            wrapper.style.position = 'relative';
            wrapper.style.zIndex = '999999';
            wrapper.style.margin = '12px 0';
            wrapper.style.padding = '8px';
            wrapper.style.border = '1px dashed #999';
            wrapper.style.background = 'rgba(255,255,255,0.96)';
            const title = document.createElement('label');
            title.textContent = labelText;
            title.style.display = 'block';
            title.style.fontSize = '12px';
            title.style.fontWeight = '600';
            title.style.marginBottom = '4px';
            const select = document.createElement('select');
            select.setAttribute('data-automation-field', fieldName);
            select.name = fieldName;
            select.style.width = '100%';
            select.style.minHeight = '40px';
            select.style.padding = '10px';
            select.style.border = '1px solid #666';
            const placeholder = document.createElement('option');
            placeholder.value = '';
            placeholder.textContent = `Select ${labelText}`;
            select.appendChild(placeholder);
            for (const option of (options || [])) {
              const opt = document.createElement('option');
              opt.value = option;
              opt.textContent = option;
              select.appendChild(opt);
            }
            wrapper.appendChild(title);
            wrapper.appendChild(select);
            host.prepend(wrapper);
          }
        }
        """,
        {"fieldName": field_name, "labelText": label, "options": options},
    )
    return f'[data-automation-field="{field_name}"]'


async def inject_file_field(page: Page, field_name: str) -> str:
    await page.evaluate(
        """
        (fieldName) => {
          const host = document.querySelector('form') || document.body;
          let input = document.querySelector(`[data-automation-file="${fieldName}"]`);
          if (!input) {
            input = document.createElement('input');
            input.type = 'file';
            input.multiple = true;
            input.accept = 'image/*';
            input.setAttribute('data-automation-file', fieldName);
            input.style.position = 'absolute';
            input.style.left = '-99999px';
            input.style.width = '1px';
            input.style.height = '1px';
            host.appendChild(input);
          }
        }
        """,
        field_name,
    )
    return f'[data-automation-file="{field_name}"]'


async def ensure_field(page: Page, field_name: str, label: str, kind: str = "text", options: list[str] | None = None) -> str:
    if kind == "files":
        return await inject_file_field(page, field_name)
    if kind == "choice":
        return await inject_select_field(page, field_name, label, options or [])
    return await inject_text_field(page, field_name, label)

