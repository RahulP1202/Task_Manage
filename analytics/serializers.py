from rest_framework import serializers
from django.db.models import Avg, Count, Sum, Q
from django.utils import timezone
from datetime import timedelta, datetime
from .models import AnalyticsSnapshot, TaskAnalytics, ProjectAnalytics, UserProductivity, AnalyticsAlert
from tasks.models import Task
from accounts.models import Project, User


class AnalyticsSnapshotSerializer(serializers.ModelSerializer):
    """Serializer for analytics snapshots"""
    
    class Meta:
        model = AnalyticsSnapshot
        fields = '__all__'


class TaskAnalyticsSerializer(serializers.ModelSerializer):
    """Serializer for task analytics"""
    
    task_title = serializers.CharField(source='task.title', read_only=True)
    task_status = serializers.CharField(source='task.status', read_only=True)
    task_priority = serializers.CharField(source='task.priority', read_only=True)
    
    class Meta:
        model = TaskAnalytics
        fields = '__all__'


class ProjectAnalyticsSerializer(serializers.ModelSerializer):
    """Serializer for project analytics"""
    
    project_name = serializers.CharField(source='project.name', read_only=True)
    project_status = serializers.CharField(source='project.status', read_only=True)
    
    class Meta:
        model = ProjectAnalytics
        fields = '__all__'


class UserProductivitySerializer(serializers.ModelSerializer):
    """Serializer for user productivity data"""
    
    user_name = serializers.CharField(source='user.full_name', read_only=True)
    user_email = serializers.CharField(source='user.email', read_only=True)
    
    class Meta:
        model = UserProductivity
        fields = '__all__'


class AnalyticsAlertSerializer(serializers.ModelSerializer):
    """Serializer for analytics alerts"""
    
    class Meta:
        model = AnalyticsAlert
        fields = '__all__'


class DashboardMetricsSerializer(serializers.Serializer):
    """Comprehensive dashboard metrics serializer"""
    
    # Overview metrics
    total_tasks = serializers.IntegerField()
    completed_tasks = serializers.IntegerField()
    in_progress_tasks = serializers.IntegerField()
    todo_tasks = serializers.IntegerField()
    review_tasks = serializers.IntegerField()
    overdue_tasks = serializers.IntegerField()
    
    total_projects = serializers.IntegerField()
    active_projects = serializers.IntegerField()
    completed_projects = serializers.IntegerField()
    
    # Performance metrics
    task_completion_rate = serializers.FloatField()
    average_task_duration = serializers.FloatField()
    productivity_score = serializers.FloatField()
    
    # Team metrics (for scrum masters)
    team_size = serializers.IntegerField()
    team_productivity = serializers.FloatField()
    
    # Trend data
    daily_completion_trend = serializers.ListField()
    weekly_productivity_trend = serializers.ListField()
    monthly_project_progress = serializers.ListField()
    
    # Recent activity
    recent_tasks = serializers.ListField()
    recent_projects = serializers.ListField()
    recent_alerts = serializers.ListField()


class TaskTrendSerializer(serializers.Serializer):
    """Serializer for task trend analysis"""
    
    date = serializers.DateField()
    completed = serializers.IntegerField()
    created = serializers.IntegerField()
    in_progress = serializers.IntegerField()
    overdue = serializers.IntegerField()


class ProjectProgressSerializer(serializers.Serializer):
    """Serializer for project progress tracking"""
    
    project_id = serializers.IntegerField()
    project_name = serializers.CharField()
    completion_percentage = serializers.FloatField()
    tasks_completed = serializers.IntegerField()
    tasks_total = serializers.IntegerField()
    days_remaining = serializers.IntegerField()
    is_on_track = serializers.BooleanField()
    risk_score = serializers.FloatField()


class TeamPerformanceSerializer(serializers.Serializer):
    """Serializer for team performance metrics"""
    
    user_id = serializers.IntegerField()
    user_name = serializers.CharField()
    user_email = serializers.CharField()
    tasks_completed = serializers.IntegerField()
    tasks_in_progress = serializers.IntegerField()
    productivity_score = serializers.FloatField()
    efficiency_score = serializers.FloatField()
    quality_score = serializers.FloatField()
    last_active = serializers.DateTimeField()


class ProductivityInsightsSerializer(serializers.Serializer):
    """Serializer for productivity insights"""
    
    peak_hours = serializers.ListField()
    most_productive_days = serializers.ListField()
    focus_time_percentage = serializers.FloatField()
    break_patterns = serializers.DictField()
    productivity_trends = serializers.ListField()
    recommendations = serializers.ListField()


class AnalyticsFilterSerializer(serializers.Serializer):
    """Serializer for analytics filtering options"""
    
    date_range = serializers.CharField(required=False)
    start_date = serializers.DateField(required=False)
    end_date = serializers.DateField(required=False)
    project_id = serializers.IntegerField(required=False)
    user_id = serializers.IntegerField(required=False)
    team_id = serializers.IntegerField(required=False)
    metric_type = serializers.CharField(required=False)
    aggregation_level = serializers.CharField(required=False)  # daily, weekly, monthly


class ExportDataSerializer(serializers.Serializer):
    """Serializer for data export requests"""
    
    export_type = serializers.ChoiceField(choices=[
        ('tasks', 'Tasks'),
        ('projects', 'Projects'),
        ('productivity', 'Productivity'),
        ('analytics', 'Analytics'),
        ('all', 'All Data')
    ])
    format = serializers.ChoiceField(choices=[
        ('csv', 'CSV'),
        ('excel', 'Excel'),
        ('json', 'JSON')
    ])
    date_range = serializers.CharField(required=False)
    filters = serializers.DictField(required=False)
