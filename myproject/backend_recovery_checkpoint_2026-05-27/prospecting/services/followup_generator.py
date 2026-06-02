# 📁 services/followup_generator.py
def generate_followup(signal):
    model = signal.vehicle_model or "the car"
    
    return f"""
Hi again! Just checking in 😊

Are you still looking for {model}?

We have some good options available right now. Let me know your budget 👍
"""
