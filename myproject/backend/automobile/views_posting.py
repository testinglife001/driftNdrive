from rest_framework.decorators import api_view
from rest_framework.response import Response

from .models import Automobile
from .serializers_copy import GroupCopySerializer


@api_view(['GET'])
def content_for_posting(request, pk):
    auto = Automobile.objects.filter(pk=pk).first()
    if not auto:
        return Response({'detail': 'Automobile not found', 'automobile_id': pk}, status=404)

    payload = GroupCopySerializer(auto).data
    payload['automobile_id'] = auto.id
    source = "caption_preview"
    caption = payload.get('caption_preview') or ""
    if not caption:
        source = "caption"
        caption = payload.get('caption') or ""
    if not caption:
        source = "group_post_text"
        caption = auto.group_post_text or ""
    if not caption:
        source = "description"
        caption = auto.description or ""
    if not caption:
        source = "title"
        caption = auto.title or ""
    if not caption:
        source = "vehicle_summary"
        caption = payload.get('vehicle_summary') or ""
    payload['caption'] = caption
    payload['caption_preview'] = caption
    payload['preview_caption'] = caption
    payload['active_caption'] = caption
    payload['caption_source'] = source
    payload['group_post_text'] = auto.group_post_text or ""
    payload['description'] = auto.description or ""
    payload['title'] = auto.title or ""
    payload['vehicle_summary'] = " ".join(
        part for part in [
            str(auto.year or "").strip(),
            str(auto.make or "").strip(),
            str(auto.model or "").strip(),
        ] if part
    ).strip()
    return Response(payload)
