from django.db import models
from django.conf import settings
from django.utils import timezone
from tasks.models import Task
from accounts.models import Project


class AnalyticsSnapshot(models.Model):
    """Daily snapshot of analytics data for historical tracking"""
    
    date = models.DateField(default=timezone.now)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, null=True, blank=True)
    
    # Task metrics
    total_tasks = models.IntegerField(default=0)
    completed_tasks = models.IntegerField(default=0)
    in_progress_tasks = models.IntegerField(default=0)
    todo_tasks = models.IntegerField(default=0)
    review_tasks = models.IntegerField(default=0)
    overdue_tasks = models.IntegerField(default=0)
    
    # Project metrics
    total_projects = models.IntegerField(default=0)
    active_projects = models.IntegerField(default=0)
    completed_projects = models.IntegerField(default=0)
    
    # Performance metrics
    task_completion_rate = models.FloatField(default=0.0)
    average_task_duration = models.FloatField(default=0.0)  # in hours
    productivity_score = models.FloatField(default=0.0)
    
    # Team metrics (for scrum masters)
    team_size = models.IntegerField(default=0)
    team_productivity = models.FloatField(default=0.0)
    
    created_at = models.DateTimeField(auto_now_add=True)
    
    class Meta:
        db_table = 'analytics_snapshots'
        verbose_name = 'Analytics Snapshot'
        verbose_name_plural = 'Analytics Snapshots'
        unique_together = ['date', 'user']
        ordering = ['-date']
    
    def __str__(self):
        user_name = self.user.full_name if self.user else 'System'
        return f"{user_name} - {self.date}"


class TaskAnalytics(models.Model):
    """Detailed task analytics for trend analysis"""
    
    task = models.ForeignKey(Task, on_delete=models.CASCADE, related_name='analytics')
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    
    # Time tracking
    estimated_hours = models.FloatField(null=True, blank=True)
    actual_hours = models.FloatField(null=True, blank=True)
    time_variance = models.FloatField(default=0.0)  # actual - estimated
    
    # Status changes tracking
    status_changes_count = models.IntegerField(default=0)
    last_status_change = models.DateTimeField(null=True, blank=True)
    
    # Performance metrics
    completion_efficiency = models.FloatField(default=0.0)  # 0-100%
    priority_accuracy = models.FloatField(default=0.0)  # how well priority matched urgency
    
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        db_table = 'task_analytics'
        verbose_name = 'Task Analytics'
        verbose_name_plural = 'Task Analytics'
        unique_together = ['task', 'user']
    
    def __str__(self):
        return f"{self.task.title} - {self.user.full_name}"


class ProjectAnalytics(models.Model):
    """Project-level analytics and performance tracking"""
    
    project = models.ForeignKey(Project, on_delete=models.CASCADE, related_name='analytics')
    
    # Project metrics
    total_tasks = models.IntegerField(default=0)
    completed_tasks = models.IntegerField(default=0)
    completion_percentage = models.FloatField(default=0.0)
    
    # Timeline metrics
    planned_duration = models.IntegerField(null=True, blank=True)  # in days
    actual_duration = models.IntegerField(null=True, blank=True)  # in days
    timeline_variance = models.FloatField(default=0.0)  # actual - planned
    
    # Budget metrics
    planned_budget = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    actual_budget = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    budget_variance = models.DecimalField(max_digits=10, decimal_places=2, default=0.0)
    
    # Team performance
    team_size = models.IntegerField(default=0)
    average_task_completion_time = models.FloatField(default=0.0)
    team_productivity_score = models.FloatField(default=0.0)
    
    # Risk indicators
    risk_score = models.FloatField(default=0.0)  # 0-100
    is_at_risk = models.BooleanField(default=False)
    
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        db_table = 'project_analytics'
        verbose_name = 'Project Analytics'
        verbose_name_plural = 'Project Analytics'
        unique_together = ['project']
    
    def __str__(self):
        return f"{self.project.name} Analytics"


class UserProductivity(models.Model):
    """User productivity tracking and insights"""
    
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='productivity')
    date = models.DateField(default=timezone.now)
    
    # Daily metrics
    tasks_completed = models.IntegerField(default=0)
    tasks_created = models.IntegerField(default=0)
    tasks_updated = models.IntegerField(default=0)
    
    # Time metrics
    total_work_hours = models.FloatField(default=0.0)
    productive_hours = models.FloatField(default=0.0)
    break_time = models.FloatField(default=0.0)
    
    # Performance scores
    productivity_score = models.FloatField(default=0.0)  # 0-100
    efficiency_score = models.FloatField(default=0.0)  # 0-100
    quality_score = models.FloatField(default=0.0)  # 0-100
    
    # Behavioral insights
    peak_productivity_hour = models.IntegerField(null=True, blank=True)  # 0-23
    most_productive_day = models.CharField(max_length=10, blank=True)  # Monday, Tuesday, etc.
    focus_time_percentage = models.FloatField(default=0.0)
    
    created_at = models.DateTimeField(auto_now_add=True)
    
    class Meta:
        db_table = 'user_productivity'
        verbose_name = 'User Productivity'
        verbose_name_plural = 'User Productivity'
        unique_together = ['user', 'date']
        ordering = ['-date']
    
    def __str__(self):
        return f"{self.user.full_name} - {self.date}"


class AnalyticsAlert(models.Model):
    """System alerts for analytics insights"""
    
    ALERT_TYPES = [
        ('performance_drop', 'Performance Drop'),
        ('deadline_risk', 'Deadline Risk'),
        ('productivity_insight', 'Productivity Insight'),
        ('team_insight', 'Team Insight'),
        ('project_risk', 'Project Risk'),
    ]
    
    SEVERITY_LEVELS = [
        ('low', 'Low'),
        ('medium', 'Medium'),
        ('high', 'High'),
        ('critical', 'Critical'),
    ]
    
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, null=True, blank=True)
    project = models.ForeignKey(Project, on_delete=models.CASCADE, null=True, blank=True)
    
    alert_type = models.CharField(max_length=20, choices=ALERT_TYPES)
    severity = models.CharField(max_length=10, choices=SEVERITY_LEVELS, default='medium')
    
    title = models.CharField(max_length=200)
    message = models.TextField()
    data = models.JSONField(default=dict)  # Additional context data
    
    is_read = models.BooleanField(default=False)
    is_resolved = models.BooleanField(default=False)
    
    created_at = models.DateTimeField(auto_now_add=True)
    resolved_at = models.DateTimeField(null=True, blank=True)
    
    class Meta:
        db_table = 'analytics_alerts'
        verbose_name = 'Analytics Alert'
        verbose_name_plural = 'Analytics Alerts'
        ordering = ['-created_at']
    
    def __str__(self):
        return f"{self.get_alert_type_display()} - {self.title}"
