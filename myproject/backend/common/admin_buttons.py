from __future__ import annotations

def _infer_button_group(label: str, css_class: str | None) -> str:
    text = (label or "").lower()
    if any(term in text for term in ("publish", "launch", "sync", "mark posted", "mark as posted")):
        return "Publish"
    if any(term in text for term in ("generate", "regenerate", "review", "preview", "alt text", "copy", "snapshot")):
        return "Generate"
    if any(term in text for term in ("restore", "retry", "queue")):
        return "Actions"
    return "Actions"


def _infer_button_variant(label: str, css_class: str | None) -> str:
    text = (label or "").lower()
    if any(term in text for term in ("publish", "launch", "sync", "mark posted", "mark as posted")):
        return "danger"
    if any(term in text for term in ("restore", "retry", "regenerate")):
        return "warning"
    if any(term in text for term in ("generate", "review", "preview", "alt text", "copy", "snapshot")):
        return "primary"
    return "secondary"


class ChangeFormButtonsMixin:
    change_form_template = "admin/custom_change_form_buttons.html"

    def get_changeform_buttons(self, request, obj=None):
        return []

    def render_change_form(self, request, context, add=False, change=False, form_url="", obj=None):
        context = dict(context)
        normalized = []
        for button in self.get_changeform_buttons(request, obj):
            label = button.get("label", "")
            css_class = button.get("class", "")
            normalized.append(
                {
                    **button,
                    "group": button.get("group") or _infer_button_group(label, css_class),
                    "variant": button.get("variant") or _infer_button_variant(label, css_class),
                }
            )
        context["custom_buttons"] = normalized
        return super().render_change_form(request, context, add, change, form_url, obj)
