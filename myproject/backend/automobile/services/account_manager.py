# 📁 3. automobile/services/account_manager.py
ACCOUNTS = [
    "fb_state.json",
    # "fb_state_2.json",
]

def get_account(index):
    return ACCOUNTS[index % len(ACCOUNTS)]