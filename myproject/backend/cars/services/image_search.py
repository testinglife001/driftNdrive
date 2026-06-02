import aiohttp

SERPAPI_URL = "https://serpapi.com/search.json"


async def search_images(session, query, api_key):
    params = {
        "engine": "google_images",
        "q": query,
        "api_key": api_key
    }

    async with session.get(SERPAPI_URL, params=params) as r:
        data = await r.json()

    return [
        img.get("original")
        for img in data.get("images_results", [])
        if img.get("original")
    ][:5]