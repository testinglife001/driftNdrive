# Guide to Acquiring Free-Tier AI API Keys

To utilize the AI tools and models in this project, you need API keys from the respective providers. The following services offer free tiers or free trial credits without requiring credit card details upon signup.

## 1. Google Gemini (Google AI Studio)
- **Use Case:** Text generation, Image generation.
- **URL:** [https://aistudio.google.com/](https://aistudio.google.com/)
- **Steps:**
  1. Sign in with your Google account.
  2. Navigate to "Get API key".
  3. Create a new API key in a new or existing Google Cloud project.
  4. **Usage:** Set `GEMINI_API_KEY` (or `GEMINI_API_KEYS` list) in your `.env` or settings.

## 2. OpenRouter
- **Use Case:** Access to various open-source models (Llama 3, Mistral, etc.) via a single API.
- **URL:** [https://openrouter.ai/](https://openrouter.ai/)
- **Steps:**
  1. Sign up/Sign in.
  2. Navigate to "Keys" in your dashboard.
  3. Generate a new API key.
  4. **Usage:** Set `OPENROUTER_API_KEY` in your settings.

## 3. Hugging Face
- **Use Case:** Inference endpoints for various image/video models.
- **URL:** [https://huggingface.co/](https://huggingface.co/)
- **Steps:**
  1. Sign up/Sign in.
  2. Go to your User Settings -> "Access Tokens".
  3. Create a new token with "read" permissions.
  4. **Usage:** Set `HUGGINGFACE_API_TOKEN` in your settings.

## 4. Fal.ai
- **Use Case:** High-quality image/video generation.
- **URL:** [https://fal.ai/](https://fal.ai/)
- **Steps:**
  1. Sign up.
  2. Go to your Dashboard -> API Keys.
  3. Generate a key.
  4. **Usage:** Set `FAL_KEY` in your settings.

## 5. Replicate
- **Use Case:** Specialized image/video generation models.
- **URL:** [https://replicate.com/](https://replicate.com/)
- **Steps:**
  1. Sign up (GitHub authentication usually).
  2. Go to your account settings -> API Tokens.
  3. Generate a token.
  4. **Usage:** Set `REPLICATE_API_TOKEN` in your settings.
