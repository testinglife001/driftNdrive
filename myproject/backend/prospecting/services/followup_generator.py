from common.ai_client import generate_text
from common.ai_prompts import prospecting_followup_prompt


def generate_followup(signal):
    try:
        return generate_text(
            prompt=prospecting_followup_prompt(signal),
            temperature=0.65,
        ).strip()
    except Exception:
        model = signal.vehicle_model or "the car"
        return (
            f"Hi again! Just checking in.\n\n"
            f"Are you still looking for {model}?\n\n"
            f"We have some good options available right now. Let me know your budget."
        )
