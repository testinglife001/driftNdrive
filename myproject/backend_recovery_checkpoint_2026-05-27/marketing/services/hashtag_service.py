# marketing/services/hashtag_service.py
from .ai_service import AIService

class HashtagService:

    @staticmethod
    def generate_hashtags(product):
        # Use AIService to generate optimized hashtags
        prompt = f"""
Generate 5-10 trending hashtags for a product in Dhaka:
{product.name}, {product.brand}, {product.category}
Only return hashtags separated by spaces, no explanations.
"""
        hashtags_data = AIService.client.chat.completions.create(
            model="gpt-4o-mini",
            messages=[{"role": "user", "content": prompt}],
            temperature=0.7,
        )
        text = hashtags_data.choices[0].message.content
        return text.strip()
    