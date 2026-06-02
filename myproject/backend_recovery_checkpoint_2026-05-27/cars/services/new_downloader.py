# 📁 services/new_downloader.py
import aiohttp


async def download_image(session, url):
    try:
        async with session.get(url, timeout=20) as r:
            if r.status != 200:
                return None
            return await r.read()
    except:
        return None