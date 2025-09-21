from django.contrib.auth.models import AbstractUser
from django.db import models
from django.utils import timezone
from django.db.models.signals import post_save, post_delete
from django.dispatch import receiver


class User(AbstractUser):
    """Custom User model with role-based permissions"""
    
    ROLE_CHOICES = [
        ('scrum_master', 'Scrum Master'),
        ('employee', 'Employee'),
    ]
    
    email = models.EmailField(unique=True)
    role = models.CharField(max_length=20, choices=ROLE_CHOICES, default='employee')
    profile_picture = models.ImageField(upload_to='profile_pictures/', null=True, blank=True)
    phone_number = models.CharField(max_length=15, blank=True)
    department = models.CharField(max_length=100, blank=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    USERNAME_FIELD = 'email'
    REQUIRED_FIELDS = ['username', 'first_name', 'last_name']
    
    class Meta:
        db_table = 'users'
        verbose_name = 'User'
        verbose_name_plural = 'Users'
    
    def __str__(self):
        return f"{self.first_name} {self.last_name} ({self.email})"
    
    @property
    def full_name(self):
        return f"{self.first_name} {self.last_name}".strip()
    
    def is_scrum_master(self):
        return self.role == 'scrum_master'
    
    def is_employee(self):
        return self.role == 'employee'


class Project(models.Model):
    """Project model for organizing tasks"""
    
    STATUS_CHOICES = [
        ('planning', 'Planning'),
        ('active', 'Active'),
        ('on_hold', 'On Hold'),
        ('completed', 'Completed'),
        ('cancelled', 'Cancelled'),
    ]
    
    PRIORITY_CHOICES = [
        ('low', 'Low'),
        ('medium', 'Medium'),
        ('high', 'High'),
        ('urgent', 'Urgent'),
    ]
    
    name = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    scrum_master = models.ForeignKey(User, on_delete=models.CASCADE, related_name='managed_projects')
    team_members = models.ManyToManyField(User, related_name='projects', blank=True)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='planning')
    priority = models.CharField(max_length=20, choices=PRIORITY_CHOICES, default='medium')
    start_date = models.DateField(null=True, blank=True)
    end_date = models.DateField(null=True, blank=True)
    budget = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    client_name = models.CharField(max_length=200, blank=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        db_table = 'projects'
        verbose_name = 'Project'
        verbose_name_plural = 'Projects'
        ordering = ['-created_at']
    
    def __str__(self):
        return self.name
    
    def get_team_members_count(self):
        return self.team_members.count()
    
    def get_tasks_count(self):
        return self.tasks.count()
    
    def get_completed_tasks_count(self):
        return self.tasks.filter(status='done').count()
    
    def get_in_progress_tasks_count(self):
        return self.tasks.filter(status='in_progress').count()
    
    def get_todo_tasks_count(self):
        return self.tasks.filter(status='todo').count()
    
    def get_review_tasks_count(self):
        return self.tasks.filter(status='review').count()
    
    def get_completion_percentage(self):
        total_tasks = self.get_tasks_count()
        if total_tasks == 0:
            return 0
        completed_tasks = self.get_completed_tasks_count()
        return round((completed_tasks / total_tasks) * 100, 2)
    
    def is_overdue(self):
        if self.end_date and self.status not in ['completed', 'cancelled']:
            return timezone.now().date() > self.end_date
        return False
    
    def get_days_remaining(self):
        if self.end_date and self.status not in ['completed', 'cancelled']:
            delta = self.end_date - timezone.now().date()
            return delta.days
        return None


class UserActivity(models.Model):
    """Track user activities for behavioral analytics"""
    
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='activities')
    activity_type = models.CharField(max_length=50)  # 'task_created', 'task_updated', 'status_changed', etc.
    description = models.TextField()
    metadata = models.JSONField(default=dict, blank=True)
    timestamp = models.DateTimeField(auto_now_add=True)
    
    class Meta:
        db_table = 'user_activities'
        verbose_name = 'User Activity'
        verbose_name_plural = 'User Activities'
        ordering = ['-timestamp']
    
    def __str__(self):
        return f"{self.user.full_name} - {self.activity_type} at {self.timestamp}"


# Analytics Integration Signals
@receiver(post_save, sender=Project)
def update_project_analytics(sender, instance, created, **kwargs):
    """Update analytics when project is created or modified"""
    from analytics.models import ProjectAnalytics, AnalyticsAlert
    from django.utils import timezone
    
    # Create or update ProjectAnalytics
    project_analytics, created_analytics = ProjectAnalytics.objects.get_or_create(
        project=instance,
        defaults={
            'total_tasks': instance.tasks.count(),
            'completed_tasks': instance.tasks.filter(status='done').count(),
            'completion_percentage': 0,
            'planned_duration': None,
            'actual_duration': None,
            'timeline_variance': 0,
            'planned_budget': instance.budget,
            'actual_budget': instance.budget,
            'budget_variance': 0,
            'team_size': instance.team_members.count(),
            'average_task_completion_time': 0,
            'team_productivity_score': 0,
            'risk_score': 0,
            'is_at_risk': False,
        }
    )
    
    if not created_analytics:
        # Update existing analytics
        total_tasks = instance.tasks.count()
        completed_tasks = instance.tasks.filter(status='done').count()
        completion_percentage = (completed_tasks / total_tasks * 100) if total_tasks > 0 else 0
        
        project_analytics.total_tasks = total_tasks
        project_analytics.completed_tasks = completed_tasks
        project_analytics.completion_percentage = completion_percentage
        project_analytics.team_size = instance.team_members.count()
        
        # Calculate risk score
        risk_score = 0
        if instance.end_date:
            days_remaining = (instance.end_date - timezone.now().date()).days
            if days_remaining < 0:
                risk_score += 50  # Overdue
            elif days_remaining < 7:
                risk_score += 30  # Less than a week
            elif days_remaining < 30:
                risk_score += 15  # Less than a month
        
        if completion_percentage < 25:
            risk_score += 30
        elif completion_percentage < 50:
            risk_score += 20
        elif completion_percentage < 75:
            risk_score += 10
        
        project_analytics.risk_score = min(risk_score, 100)
        project_analytics.is_at_risk = risk_score > 50
        project_analytics.save()
    
    # Create alerts for important events
    if created:
        # New project created
        AnalyticsAlert.objects.create(
            user=instance.scrum_master,
            project=instance,
            alert_type='project_risk',
            severity='low',
            title='New Project Created',
            message=f'Project "{instance.name}" has been created and is ready for planning.',
            data={'project_id': instance.id, 'creation_time': timezone.now().isoformat()}
        )
    
    # Check for project risks
    if instance.end_date and (instance.end_date - timezone.now().date()).days < 7:
        AnalyticsAlert.objects.create(
            user=instance.scrum_master,
            project=instance,
            alert_type='deadline_risk',
            severity='high',
            title='Project Deadline Approaching',
            message=f'Project "{instance.name}" deadline is approaching in less than 7 days.',
            data={'project_id': instance.id, 'deadline': instance.end_date.isoformat()}
        )


@receiver(post_delete, sender=Project)
def cleanup_project_analytics(sender, instance, **kwargs):
    """Clean up analytics when project is deleted"""
    from analytics.models import ProjectAnalytics
    
    # Remove associated ProjectAnalytics
    ProjectAnalytics.objects.filter(project=instance).delete()