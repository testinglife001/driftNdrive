# Installation Steps

## 1. Install dependencies
```bash
pip install cloudinary django-cloudinary-storage pillow requests Pillow celery redis django-celery-beat
# For ads (optional, only if you have Meta Ad Account):
pip install facebook-business
```

## 2. Place files
```
marketing/
  __init__.py
  models.py
  admin.py
  tasks.py
  views.py
  views_admin.py
  urls.py
  urls_admin.py
  signals.py
  apps.py
  services/
    __init__.py
    ai_service.py
    banner_service.py
    facebook_service.py
    stories_service.py
    reels_service.py
    catalog_service.py
    groups_service.py
    ads_service.py
  templates/
    admin/marketing/group_post_copy.html
```

## 3. Update settings.py
- Add apps (see SETTINGS_ADDITIONS.py)
- Add Cloudinary config
- Add Celery config

## 4. Update root urls.py
```python
urlpatterns = [
    path("admin/", admin.site.urls),
    path("",       include("marketing.urls_admin")),   # admin action buttons
    path("api/marketing/", include("marketing.urls")), # REST API
    # ... other urls
]
```

## 5. Migrate
```bash
python manage.py makemigrations marketing
python manage.py migrate
```

## 6. Run
```bash
# Terminal 1:
python manage.py runserver

# Terminal 2 (Celery worker):
celery -A marketplace worker --loglevel=info --concurrency=4

# Terminal 3 (Celery beat scheduler):
celery -A marketplace beat --loglevel=info --scheduler django_celery_beat.schedulers:DatabaseScheduler
```

## 7. Workflow
1. Go to Admin → Products → Add Product
2. Fill in details, upload images (or paste image URLs)
3. Select 1+ products → Action: "🚀 Generate ALL Drafts"
4. Review in: Generated Posts / Facebook Stories / Facebook Reels / Banner Videos
5. Click ▶ Publish on each (green button) when satisfied
6. For Group Posts: copy text from Group Post Queue and paste manually into groups
