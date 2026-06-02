# social_media_manager/models/remaining_models.py

from django.db import models
from django.utils import timezone
from social_media_manager.models.social_platform import SocialAccount, SocialPlatform
from social_media_manager.models.content import SocialPost, PostMedia, PostTemplate, PostTag, PostHashtag

# -----------------------------
# Scheduling System
# -----------------------------
class PostSchedule(models.Model):
    post = models.OneToOneField(SocialPost, on_delete=models.CASCADE, related_name='schedule')
    scheduled_time = models.DateTimeField()
    timezone = models.CharField(max_length=50, default='UTC')
    recurring = models.BooleanField(default=False)
    status = models.CharField(max_length=20, choices=[('pending','Pending'),('completed','Completed'),('failed','Failed')], default='pending')

    class Meta:
        ordering = ['scheduled_time']
        verbose_name = "Post Schedule"
        verbose_name_plural = "Post Schedules"

    def __str__(self):
        return f"Schedule for {self.post.title}"


class RecurringSchedule(models.Model):
    post_schedule = models.ForeignKey(PostSchedule, on_delete=models.CASCADE, related_name='recurrences')
    recurrence_rule = models.CharField(max_length=200)  # e.g., cron expression
    end_date = models.DateTimeField(blank=True, null=True)

    class Meta:
        verbose_name = "Recurring Schedule"
        verbose_name_plural = "Recurring Schedules"

    def __str__(self):
        return f"Recurring for {self.post_schedule.post.title}"


class CalendarEvent(models.Model):
    title = models.CharField(max_length=150)
    start_time = models.DateTimeField()
    end_time = models.DateTimeField()
    post = models.ForeignKey(SocialPost, on_delete=models.SET_NULL, null=True, blank=True)

    class Meta:
        ordering = ['start_time']
        verbose_name = "Calendar Event"
        verbose_name_plural = "Calendar Events"

    def __str__(self):
        return self.title

# -----------------------------
# Campaign System
# -----------------------------
class Campaign(models.Model):
    name = models.CharField(max_length=150)
    start_date = models.DateField()
    end_date = models.DateField()
    budget = models.DecimalField(max_digits=12, decimal_places=2)
    workspace = models.ForeignKey('collaboration.Workspace', on_delete=models.CASCADE, related_name='campaigns', null=True, blank=True)

    class Meta:
        ordering = ['-start_date']
        verbose_name = "Campaign"
        verbose_name_plural = "Campaigns"

    def __str__(self):
        return self.name


class CampaignPost(models.Model):
    campaign = models.ForeignKey(Campaign, on_delete=models.CASCADE, related_name='campaign_posts')
    post = models.ForeignKey(SocialPost, on_delete=models.CASCADE, related_name='campaign_links')

    class Meta:
        unique_together = ('campaign', 'post')
        verbose_name = "Campaign Post"
        verbose_name_plural = "Campaign Posts"

    def __str__(self):
        return f"{self.post.title} in {self.campaign.name}"


class CampaignBudget(models.Model):
    campaign = models.OneToOneField(Campaign, on_delete=models.CASCADE, related_name='budget_details')
    allocated = models.DecimalField(max_digits=12, decimal_places=2)
    spent = models.DecimalField(max_digits=12, decimal_places=2, default=0.0)

    class Meta:
        verbose_name = "Campaign Budget"
        verbose_name_plural = "Campaign Budgets"

    def __str__(self):
        return f"Budget for {self.campaign.name}"

# -----------------------------
# Analytics System
# -----------------------------
class EngagementMetric(models.Model):
    post = models.ForeignKey(SocialPost, on_delete=models.CASCADE, related_name='engagements')
    likes = models.IntegerField(default=0)
    comments = models.IntegerField(default=0)
    shares = models.IntegerField(default=0)
    impressions = models.IntegerField(default=0)
    date = models.DateField(default=timezone.now)

    class Meta:
        ordering = ['-date']
        verbose_name = "Engagement Metric"
        verbose_name_plural = "Engagement Metrics"

    def __str__(self):
        return f"Metrics for {self.post.title} on {self.date}"


class AudienceInsight(models.Model):
    platform = models.ForeignKey(SocialPlatform, on_delete=models.CASCADE, related_name='audience_insights')
    demographics = models.JSONField()  # e.g., {"age": {"18-24": 30}, "gender": {"male": 60, "female": 40}}
    date = models.DateField(default=timezone.now)

    class Meta:
        verbose_name = "Audience Insight"
        verbose_name_plural = "Audience Insights"

    def __str__(self):
        return f"Audience Insight {self.platform.name} on {self.date}"


class PostPerformance(models.Model):
    post = models.OneToOneField(SocialPost, on_delete=models.CASCADE, related_name='performance')
    reach = models.IntegerField(default=0)
    ctr = models.FloatField(default=0.0)
    engagement_rate = models.FloatField(default=0.0)

    class Meta:
        verbose_name = "Post Performance"
        verbose_name_plural = "Post Performances"

    def __str__(self):
        return f"Performance for {self.post.title}"

# -----------------------------
# Media Library
# -----------------------------
class MediaAsset(models.Model):
    file_url = models.URLField()
    file_type = models.CharField(max_length=20, choices=[('image','Image'),('video','Video')])
    uploaded_at = models.DateTimeField(default=timezone.now)
    uploaded_by = models.ForeignKey('collaboration.TeamMember', on_delete=models.SET_NULL, null=True, blank=True)

    class Meta:
        ordering = ['-uploaded_at']
        verbose_name = "Media Asset"
        verbose_name_plural = "Media Assets"

    def __str__(self):
        return self.file_url


class MediaCollection(models.Model):
    name = models.CharField(max_length=150)
    assets = models.ManyToManyField(MediaAsset, blank=True, related_name='collections')

    class Meta:
        verbose_name = "Media Collection"
        verbose_name_plural = "Media Collections"

    def __str__(self):
        return self.name


class MediaTag(models.Model):
    name = models.CharField(max_length=50, unique=True)
    assets = models.ManyToManyField(MediaAsset, blank=True, related_name='tags')

    class Meta:
        verbose_name = "Media Tag"
        verbose_name_plural = "Media Tags"

    def __str__(self):
        return self.name

# -----------------------------
# Automation System
# -----------------------------
class AutomationRule(models.Model):
    name = models.CharField(max_length=150)
    description = models.TextField(blank=True, null=True)
    active = models.BooleanField(default=True)

    class Meta:
        verbose_name = "Automation Rule"
        verbose_name_plural = "Automation Rules"

    def __str__(self):
        return self.name


class AutomationTrigger(models.Model):
    rule = models.ForeignKey(AutomationRule, on_delete=models.CASCADE, related_name='triggers')
    event_type = models.CharField(max_length=100)  # e.g., new_vehicle, post_published

    class Meta:
        verbose_name = "Automation Trigger"
        verbose_name_plural = "Automation Triggers"

    def __str__(self):
        return f"{self.event_type} -> {self.rule.name}"


class AutomationAction(models.Model):
    trigger = models.ForeignKey(AutomationTrigger, on_delete=models.CASCADE, related_name='actions')
    action_type = models.CharField(max_length=100)  # e.g., create_post, schedule_post
    parameters = models.JSONField(blank=True, null=True)

    class Meta:
        verbose_name = "Automation Action"
        verbose_name_plural = "Automation Actions"

    def __str__(self):
        return f"{self.action_type} for {self.trigger.rule.name}"

# -----------------------------
# Team Collaboration
# -----------------------------
class Workspace(models.Model):
    name = models.CharField(max_length=150)
    description = models.TextField(blank=True, null=True)

    class Meta:
        verbose_name = "Workspace"
        verbose_name_plural = "Workspaces"

    def __str__(self):
        return self.name


class TeamMember(models.Model):
    workspace = models.ForeignKey(Workspace, on_delete=models.CASCADE, related_name='members')
    user_id = models.CharField(max_length=100)
    role = models.CharField(max_length=50, choices=[('admin','Admin'),('editor','Editor'),('viewer','Viewer')])

    class Meta:
        unique_together = ('workspace', 'user_id')
        verbose_name = "Team Member"
        verbose_name_plural = "Team Members"

    def __str__(self):
        return f"{self.user_id} ({self.role})"


class Task(models.Model):
    workspace = models.ForeignKey(Workspace, on_delete=models.CASCADE, related_name='tasks')
    title = models.CharField(max_length=150)
    description = models.TextField(blank=True, null=True)
    assigned_to = models.ForeignKey(TeamMember, on_delete=models.SET_NULL, null=True, blank=True)
    due_date = models.DateTimeField(blank=True, null=True)
    completed = models.BooleanField(default=False)

    class Meta:
        verbose_name = "Task"
        verbose_name_plural = "Tasks"

    def __str__(self):
        return self.title


class TaskComment(models.Model):
    task = models.ForeignKey(Task, on_delete=models.CASCADE, related_name='comments')
    member = models.ForeignKey(TeamMember, on_delete=models.CASCADE)
    comment = models.TextField()
    created_at = models.DateTimeField(default=timezone.now)

    class Meta:
        ordering = ['created_at']
        verbose_name = "Task Comment"
        verbose_name_plural = "Task Comments"

    def __str__(self):
        return f"Comment by {self.member.user_id} on {self.task.title}"

# -----------------------------
# Vehicle Marketing / Inventory
# -----------------------------
class VehiclePromotion(models.Model):
    vehicle_id = models.CharField(max_length=100)
    post_template = models.ForeignKey('InventoryPostTemplate', on_delete=models.SET_NULL, null=True)
    campaign = models.ForeignKey(Campaign, on_delete=models.SET_NULL, null=True, blank=True)

    class Meta:
        verbose_name = "Vehicle Promotion"
        verbose_name_plural = "Vehicle Promotions"

    def __str__(self):
        return f"Promotion for vehicle {self.vehicle_id}"


class InventoryPostTemplate(models.Model):
    title = models.CharField(max_length=150)
    caption_template = models.TextField()
    media_urls = models.JSONField(blank=True, null=True)

    class Meta:
        verbose_name = "Inventory Post Template"
        verbose_name_plural = "Inventory Post Templates"

    def __str__(self):
        return self.title

# -----------------------------
# Integrations / Webhooks
# -----------------------------
class Integration(models.Model):
    name = models.CharField(max_length=150)
    platform = models.ForeignKey(SocialPlatform, on_delete=models.CASCADE)
    active = models.BooleanField(default=True)

    class Meta:
        verbose_name = "Integration"
        verbose_name_plural = "Integrations"

    def __str__(self):
        return self.name


class Webhook(models.Model):
    integration = models.ForeignKey(Integration, on_delete=models.CASCADE, related_name='webhooks')
    event_type = models.CharField(max_length=100)
    url = models.URLField()
    active = models.BooleanField(default=True)

    class Meta:
        verbose_name = "Webhook"
        verbose_name_plural = "Webhooks"

    def __str__(self):
        return f"{self.event_type} -> {self.url}"


class Notification(models.Model):
    workspace = models.ForeignKey(Workspace, on_delete=models.CASCADE, related_name='notifications')
    title = models.CharField(max_length=150)
    message = models.TextField()
    read = models.BooleanField(default=False)
    created_at = models.DateTimeField(default=timezone.now)

    class Meta:
        ordering = ['-created_at']
        verbose_name = "Notification"
        verbose_name_plural = "Notifications"

    def __str__(self):
        return self.title