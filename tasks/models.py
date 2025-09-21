from django.db import models
from django.utils import timezone
from accounts.models import User, Project
from django.db.models.signals import post_save, post_delete
from django.dispatch import receiver


class TaskCategory(models.Model):
    """Task categorization model"""
    
    name = models.CharField(max_length=100, unique=True)
    description = models.TextField(blank=True)
    color = models.CharField(max_length=7, default='#007bff')  # Hex color code
    created_at = models.DateTimeField(auto_now_add=True)
    
    class Meta:
        db_table = 'task_categories'
        verbose_name = 'Task Category'
        verbose_name_plural = 'Task Categories'
        ordering = ['name']
    
    def __str__(self):
        return self.name


class Task(models.Model):
    """Main Task model"""
    
    STATUS_CHOICES = [
        ('todo', 'To Do'),
        ('in_progress', 'In Progress'),
        ('review', 'Review'),
        ('done', 'Done'),
    ]
    
    PRIORITY_CHOICES = [
        ('low', 'Low'),
        ('medium', 'Medium'),
        ('high', 'High'),
        ('urgent', 'Urgent'),
    ]
    
    COMPLEXITY_CHOICES = [
        ('simple', 'Simple'),
        ('moderate', 'Moderate'),
        ('complex', 'Complex'),
    ]
    
    title = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    project = models.ForeignKey(Project, on_delete=models.CASCADE, related_name='tasks')
    category = models.ForeignKey(TaskCategory, on_delete=models.SET_NULL, null=True, blank=True)
    assigned_to = models.ForeignKey(User, on_delete=models.CASCADE, related_name='assigned_tasks')
    created_by = models.ForeignKey(User, on_delete=models.CASCADE, related_name='created_tasks')
    
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='todo')
    priority = models.CharField(max_length=10, choices=PRIORITY_CHOICES, default='medium')
    complexity = models.CharField(max_length=10, choices=COMPLEXITY_CHOICES, default='moderate')
    
    start_date = models.DateTimeField(null=True, blank=True)
    end_date = models.DateTimeField(null=True, blank=True)
    due_date = models.DateTimeField(null=True, blank=True)
    estimated_hours = models.PositiveIntegerField(null=True, blank=True)
    actual_hours = models.PositiveIntegerField(default=0)
    
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    completed_at = models.DateTimeField(null=True, blank=True)
    
    class Meta:
        db_table = 'tasks'
        verbose_name = 'Task'
        verbose_name_plural = 'Tasks'
        ordering = ['-created_at']
    
    def __str__(self):
        return self.title
    
    def save(self, *args, **kwargs):
        # Auto-set completed_at when status changes to 'done'
        if self.status == 'done' and not self.completed_at:
            self.completed_at = timezone.now()
        elif self.status != 'done' and self.completed_at:
            self.completed_at = None
        super().save(*args, **kwargs)
    
    @property
    def is_overdue(self):
        if self.due_date and self.status != 'done':
            return timezone.now() > self.due_date
        return False
    
    @property
    def days_until_due(self):
        if self.due_date and self.status != 'done':
            delta = self.due_date - timezone.now()
            return delta.days
        return None
    
    def get_time_spent(self):
        """Calculate total time spent on this task"""
        return self.time_entries.aggregate(
            total_hours=models.Sum('hours')
        )['total_hours'] or 0


class TaskComment(models.Model):
    """Comments on tasks for collaboration"""
    
    task = models.ForeignKey(Task, on_delete=models.CASCADE, related_name='comments')
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='task_comments')
    content = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        db_table = 'task_comments'
        verbose_name = 'Task Comment'
        verbose_name_plural = 'Task Comments'
        ordering = ['created_at']
    
    def __str__(self):
        return f"Comment by {self.user.full_name} on {self.task.title}"


class TaskAttachment(models.Model):
    """File attachments for tasks"""
    
    task = models.ForeignKey(Task, on_delete=models.CASCADE, related_name='attachments')
    uploaded_by = models.ForeignKey(User, on_delete=models.CASCADE, related_name='task_attachments')
    file = models.FileField(upload_to='task_attachments/')
    filename = models.CharField(max_length=255)
    file_size = models.PositiveIntegerField()
    uploaded_at = models.DateTimeField(auto_now_add=True)
    
    class Meta:
        db_table = 'task_attachments'
        verbose_name = 'Task Attachment'
        verbose_name_plural = 'Task Attachments'
        ordering = ['-uploaded_at']
    
    def __str__(self):
        return f"{self.filename} - {self.task.title}"


class TimeEntry(models.Model):
    """Time tracking for tasks"""
    
    task = models.ForeignKey(Task, on_delete=models.CASCADE, related_name='time_entries')
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='time_entries')
    hours = models.DecimalField(max_digits=5, decimal_places=2)
    description = models.TextField(blank=True)
    date = models.DateField()
    created_at = models.DateTimeField(auto_now_add=True)
    
    class Meta:
        db_table = 'time_entries'
        verbose_name = 'Time Entry'
        verbose_name_plural = 'Time Entries'
        ordering = ['-date', '-created_at']
    
    def __str__(self):
        return f"{self.user.full_name} - {self.hours}h on {self.task.title}"


class TaskHistory(models.Model):
    """Track changes to tasks for audit trail"""
    
    task = models.ForeignKey(Task, on_delete=models.CASCADE, related_name='history')
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='task_history')
    action = models.CharField(max_length=50)  # 'created', 'updated', 'status_changed', etc.
    field_name = models.CharField(max_length=50, blank=True)
    old_value = models.TextField(blank=True)
    new_value = models.TextField(blank=True)
    timestamp = models.DateTimeField(auto_now_add=True)
    
    class Meta:
        db_table = 'task_history'
        verbose_name = 'Task History'
        verbose_name_plural = 'Task Histories'
        ordering = ['-timestamp']
    
    def __str__(self):
        return f"{self.task.title} - {self.action} by {self.user.full_name}"


# Analytics Integration Signals
@receiver(post_save, sender=Task)
def update_task_analytics(sender, instance, created, **kwargs):
    """Update analytics when task is created or modified"""
    from analytics.models import TaskAnalytics, AnalyticsSnapshot, AnalyticsAlert
    from django.utils import timezone
    
    # Create or update TaskAnalytics
    task_analytics, created_analytics = TaskAnalytics.objects.get_or_create(
        task=instance,
        user=instance.assigned_to,
        defaults={
            'estimated_hours': instance.estimated_hours,
            'actual_hours': instance.actual_hours,
            'time_variance': (instance.actual_hours or 0) - (instance.estimated_hours or 0),
            'status_changes_count': 1,
            'last_status_change': timezone.now(),
        }
    )
    
    if not created_analytics:
        # Update existing analytics
        task_analytics.estimated_hours = instance.estimated_hours
        task_analytics.actual_hours = instance.actual_hours
        task_analytics.time_variance = (instance.actual_hours or 0) - (instance.estimated_hours or 0)
        task_analytics.status_changes_count += 1
        task_analytics.last_status_change = timezone.now()
        task_analytics.save()
    
    # Update daily analytics snapshot
    today = timezone.now().date()
    snapshot, created_snapshot = AnalyticsSnapshot.objects.get_or_create(
        user=instance.assigned_to,
        date=today,
        defaults={}
    )
    
    # Recalculate snapshot metrics
    user_tasks = Task.objects.filter(assigned_to=instance.assigned_to)
    snapshot.total_tasks = user_tasks.count()
    snapshot.completed_tasks = user_tasks.filter(status='done').count()
    snapshot.in_progress_tasks = user_tasks.filter(status='in_progress').count()
    snapshot.todo_tasks = user_tasks.filter(status='todo').count()
    snapshot.review_tasks = user_tasks.filter(status='review').count()
    snapshot.overdue_tasks = user_tasks.filter(
        due_date__lt=timezone.now(),
        status__in=['todo', 'in_progress', 'review']
    ).count()
    
    # Calculate completion rate
    snapshot.task_completion_rate = (snapshot.completed_tasks / snapshot.total_tasks * 100) if snapshot.total_tasks > 0 else 0
    snapshot.save()
    
    # Create alerts for important events
    if instance.status == 'done' and not created:
        # Task completed
        AnalyticsAlert.objects.create(
            user=instance.assigned_to,
            project=instance.project,
            alert_type='productivity_insight',
            severity='low',
            title='Task Completed',
            message=f'Task "{instance.title}" has been completed successfully.',
            data={'task_id': instance.id, 'completion_time': timezone.now().isoformat()}
        )
    
    if instance.is_overdue and instance.status != 'done':
        # Task is overdue
        AnalyticsAlert.objects.create(
            user=instance.assigned_to,
            project=instance.project,
            alert_type='deadline_risk',
            severity='high',
            title='Task Overdue',
            message=f'Task "{instance.title}" is overdue and needs attention.',
            data={'task_id': instance.id, 'due_date': instance.due_date.isoformat() if instance.due_date else None}
        )


@receiver(post_delete, sender=Task)
def cleanup_task_analytics(sender, instance, **kwargs):
    """Clean up analytics when task is deleted"""
    from analytics.models import TaskAnalytics
    
    # Remove associated TaskAnalytics
    TaskAnalytics.objects.filter(task=instance).delete()


@receiver(post_save, sender=TimeEntry)
def update_time_analytics(sender, instance, created, **kwargs):
    """Update analytics when time entry is added"""
    from analytics.models import TaskAnalytics
    
    # Update task analytics with actual hours
    try:
        task_analytics = TaskAnalytics.objects.get(
            task=instance.task,
            user=instance.user
        )
        
        # Calculate total actual hours from all time entries
        total_hours = instance.task.time_entries.aggregate(
            total=models.Sum('hours')
        )['total'] or 0
        
        task_analytics.actual_hours = total_hours
        task_analytics.time_variance = total_hours - (task_analytics.estimated_hours or 0)
        task_analytics.save()
    except TaskAnalytics.DoesNotExist:
        pass