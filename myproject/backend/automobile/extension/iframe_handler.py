from __future__ import annotations

from playwright.async_api import Frame, Page


async def resolve_frame(page: Page, frame_index: int = 0, frame_url: str = "") -> Frame:
    frames = page.frames
    if frame_url:
        for frame in frames:
            if frame.url and frame_url in frame.url:
                return frame
    if 0 <= frame_index < len(frames):
        return frames[frame_index]
    return page.main_frame

