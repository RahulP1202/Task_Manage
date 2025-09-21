from django.contrib import admin
from .models import TaskCategory, Task, TaskComment, TaskAttachment, TimeEntry, TaskHistory


@admin.register(TaskCategory)
class TaskCategoryAdmin(admin.ModelAdmin):
    """Task Category Admin"""
    
    list_display = ('name', 'color', 'created_at')
    search_fields = ('name', 'description')
    ordering = ('name',)


@admin.register(Task)
class TaskAdmin(admin.ModelAdmin):
    """Task Admin"""
    
    list_display = ('title', 'project', 'assigned_to', 'status', 'priority', 'start_date', 'end_date', 'due_date', 'is_overdue', 'created_at')
    list_filter = ('status', 'priority', 'complexity', 'project', 'created_at', 'start_date', 'end_date', 'due_date')
    search_fields = ('title', 'description', 'assigned_to__email', 'project__name')
    readonly_fields = ('created_at', 'updated_at', 'completed_at')
    ordering = ('-created_at',)
    
    fieldsets = (
        ('Basic Info', {
            'fields': ('title', 'description', 'project', 'category')
        }),
        ('Assignment', {
            'fields': ('assigned_to', 'created_by')
        }),
        ('Status & Priority', {
            'fields': ('status', 'priority', 'complexity')
        }),
        ('Timeline', {
            'fields': ('start_date', 'end_date', 'due_date', 'estimated_hours', 'actual_hours')
        }),
        ('Metadata', {
            'fields': ('is_active', 'created_at', 'updated_at', 'completed_at')
        }),
    )


@admin.register(TaskComment)
class TaskCommentAdmin(admin.ModelAdmin):
    """Task Comment Admin"""
    
    list_display = ('task', 'user', 'content_preview', 'created_at')
    list_filter = ('created_at', 'user__role')
    search_fields = ('task__title', 'user__email', 'content')
    readonly_fields = ('created_at', 'updated_at')
    ordering = ('-created_at',)
    
    def content_preview(self, obj):
        return obj.content[:50] + '...' if len(obj.content) > 50 else obj.content
    content_preview.short_description = 'Content Preview'


@admin.register(TaskAttachment)
class TaskAttachmentAdmin(admin.ModelAdmin):
    """Task Attachment Admin"""
    
    list_display = ('filename', 'task', 'uploaded_by', 'file_size', 'uploaded_at')
    list_filter = ('uploaded_at', 'uploaded_by__role')
    search_fields = ('filename', 'task__title', 'uploaded_by__email')
    readonly_fields = ('uploaded_at', 'file_size')
    ordering = ('-uploaded_at',)


@admin.register(TimeEntry)
class TimeEntryAdmin(admin.ModelAdmin):
    """Time Entry Admin"""
    
    list_display = ('user', 'task', 'hours', 'date', 'created_at')
    list_filter = ('date', 'user__role', 'created_at')
    search_fields = ('user__email', 'task__title', 'description')
    ordering = ('-date', '-created_at')


@admin.register(TaskHistory)
class TaskHistoryAdmin(admin.ModelAdmin):
    """Task History Admin"""
    
    list_display = ('task', 'user', 'action', 'field_name', 'timestamp')
    list_filter = ('action', 'timestamp', 'user__role')
    search_fields = ('task__title', 'user__email', 'action')
    readonly_fields = ('timestamp',)
    ordering = ('-timestamp',)