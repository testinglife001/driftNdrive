# engagement/urls.py

from django.urls import path
from .views import FavoriteListCreate,CompareListCreate
urlpatterns=[

path("favorites/",FavoriteListCreate.as_view()),

path("compare/",CompareListCreate.as_view())

]