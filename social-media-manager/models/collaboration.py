social_media_manager/models/collaboration.py
from django.db import models
from django.conf import settings

User = settings.AUTH_USER_MODEL


class Workspace(models.Model):

    name = models.CharField(max_length=200)

    owner = models.ForeignKey(User, on_delete=models.CASCADE)


class TeamMember(models.Model):

    workspace = models.ForeignKey(Workspace, on_delete=models.CASCADE)

    user = models.ForeignKey(User, on_delete=models.CASCADE)

    role = models.CharField(max_length=100)


class Task(models.Model):

    title = models.CharField(max_length=200)

    assigned_to = models.ForeignKey(User, on_delete=models.SET_NULL, null=True)

    due_date = models.DateTimeField()


class TaskComment(models.Model):

    task = models.ForeignKey(Task, on_delete=models.CASCADE)

    user = models.ForeignKey(User, on_delete=models.CASCADE)

    comment = models.TextField()