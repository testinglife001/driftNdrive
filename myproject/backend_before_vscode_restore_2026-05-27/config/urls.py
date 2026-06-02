from django.contrib import admin
from django.urls import include, path

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/assets/', include('mycars.assets.urls')),
    path('api/studio/', include('mycars.studio.urls')),
    path('api/mods/', include('mycars.mods.urls')),
]
