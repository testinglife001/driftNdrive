# accounts/permissions.py

from rest_framework.permissions import BasePermission


class IsAdmin(BasePermission):

    def has_permission(self, request, view):

        return request.user.is_authenticated and request.user.role == "admin"



class IsAuthor(BasePermission):

    def has_permission(self, request, view):

        return request.user.is_authenticated and request.user.role == "author"



class IsAdminOrAuthor(BasePermission):

    def has_permission(self, request, view):

        return request.user.is_authenticated and request.user.role in ["admin","author"]