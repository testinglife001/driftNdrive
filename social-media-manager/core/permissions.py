core/permissions.py

from rest_framework.permissions import BasePermission


class IsOrganizationAdmin(BasePermission):

    def has_permission(self, request, view):
        return request.user.role == "org_admin"


class IsDealershipManager(BasePermission):

    def has_permission(self, request, view):
        return request.user.role in ["org_admin", "manager"]


class IsContentCreator(BasePermission):

    def has_permission(self, request, view):
        return request.user.role in ["org_admin", "manager", "creator"]