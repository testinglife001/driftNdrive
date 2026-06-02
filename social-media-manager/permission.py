# social_media_manager/permissions.py

from rest_framework import permissions

class IsWorkspaceAdmin(permissions.BasePermission):
    """
    Only allow workspace admins to edit certain objects.
    """

    def has_object_permission(self, request, view, obj):
        if hasattr(obj, 'workspace'):
            return obj.workspace.members.filter(user_id=request.user.id, role='admin').exists()
        return False

class IsTeamMemberOrReadOnly(permissions.BasePermission):
    """
    Read-only access for non-members; full access for team members.
    """
    def has_object_permission(self, request, view, obj):
        if hasattr(obj, 'workspace'):
            if request.method in permissions.SAFE_METHODS:
                return True
            return obj.workspace.members.filter(user_id=request.user.id).exists()
        return False