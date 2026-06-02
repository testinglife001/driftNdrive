# 📁 automobile/services/group_profiles.py
from .group_store import GROUPS

def get_groups_for_account(account_key: str):
    return [g["url"] for g in GROUPS if g["account"] == account_key]

def split_batches(groups, size=5):
    return [groups[i:i+size] for i in range(0, len(groups), size)]