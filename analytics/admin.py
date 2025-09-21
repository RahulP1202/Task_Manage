from django.contrib import admin
from .models import AnalyticsSnapshot, TaskAnalytics, ProjectAnalytics, UserProductivity, AnalyticsAlert


@admin.register(AnalyticsSnapshot)
class AnalyticsSnapshotAdmin(admin.ModelAdmin):
    list_display = ['date', 'user', 'total_tasks', 'completed_tasks', 'task_completion_rate', 'productivity_score']
    list_filter = ['date', 'user', 'created_at']
    search_fields = ['user__email', 'user__first_name', 'user__last_name']
    readonly_fields = ['created_at']
    date_hierarchy = 'date'
    ordering = ['-date']


@admin.register(TaskAnalytics)
class TaskAnalyticsAdmin(admin.ModelAdmin):
    list_display = ['task', 'user', 'estimated_hours', 'actual_hours', 'time_variance', 'completion_efficiency']
    list_filter = ['created_at', 'updated_at', 'user']
    search_fields = ['task__title', 'user__email', 'user__first_name', 'user__last_name']
    readonly_fields = ['created_at', 'updated_at']


@admin.register(ProjectAnalytics)
class ProjectAnalyticsAdmin(admin.ModelAdmin):
    list_display = ['project', 'completion_percentage', 'timeline_variance', 'budget_variance', 'risk_score', 'is_at_risk']
    list_filter = ['is_at_risk', 'created_at', 'updated_at']
    search_fields = ['project__name']
    readonly_fields = ['created_at', 'updated_at']


@admin.register(UserProductivity)
class UserProductivityAdmin(admin.ModelAdmin):
    list_display = ['user', 'date', 'productivity_score', 'efficiency_score', 'quality_score', 'tasks_completed']
    list_filter = ['date', 'created_at', 'user']
    search_fields = ['user__email', 'user__first_name', 'user__last_name']
    readonly_fields = ['created_at']
    date_hierarchy = 'date'
    ordering = ['-date']


@admin.register(AnalyticsAlert)
class AnalyticsAlertAdmin(admin.ModelAdmin):
    list_display = ['title', 'alert_type', 'severity', 'user', 'is_read', 'is_resolved', 'created_at']
    list_filter = ['alert_type', 'severity', 'is_read', 'is_resolved', 'created_at']
    search_fields = ['title', 'message', 'user__email', 'user__first_name', 'user__last_name']
    readonly_fields = ['created_at', 'resolved_at']
    date_hierarchy = 'created_at'
    ordering = ['-created_at']
    
    actions = ['mark_as_read', 'mark_as_resolved']
    
    def mark_as_read(self, request, queryset):
        queryset.update(is_read=True)
        self.message_user(request, f"{queryset.count()} alerts marked as read.")
    mark_as_read.short_description = "Mark selected alerts as read"
    
    def mark_as_resolved(self, request, queryset):
        from django.utils import timezone
        queryset.update(is_resolved=True, resolved_at=timezone.now())
        self.message_user(request, f"{queryset.count()} alerts marked as resolved.")
    mark_as_resolved.short_description = "Mark selected alerts as resolved"
