# marketing/services/hashtag_service.py
from common.ai_client import generate_text

class HashtagService:

    @staticmethod
    def generate_hashtags(product):
        # Use AIService to generate optimized hashtags
        prompt = f"""
Generate 5-10 trending hashtags for a product in Dhaka:
{product.name}, {product.brand}, {product.category}
Only return hashtags separated by spaces, no explanations.
"""
        return generate_text(prompt=prompt, temperature=0.7).strip()
    
