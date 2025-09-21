from rest_framework import serializers
from accounts.models import User, Project
from .models import TaskCategory, Task, TaskComment, TaskAttachment, TimeEntry, TaskHistory


class TaskCategorySerializer(serializers.ModelSerializer):
    """Serializer for task categories"""
    
    class Meta:
        model = TaskCategory
        fields = ('id', 'name', 'description', 'color', 'created_at')
        read_only_fields = ('id', 'created_at')


class TaskSerializer(serializers.ModelSerializer):
    """Serializer for tasks"""
    
    assigned_to_name = serializers.CharField(source='assigned_to.full_name', read_only=True)
    created_by_name = serializers.CharField(source='created_by.full_name', read_only=True)
    project_name = serializers.CharField(source='project.name', read_only=True)
    category_name = serializers.CharField(source='category.name', read_only=True)
    is_overdue = serializers.ReadOnlyField()
    days_until_due = serializers.ReadOnlyField()
    time_spent = serializers.SerializerMethodField()
    comments_count = serializers.SerializerMethodField()
    attachments_count = serializers.SerializerMethodField()
    
    class Meta:
        model = Task
        fields = ('id', 'title', 'description', 'project', 'project_name', 'category', 'category_name',
                 'assigned_to', 'assigned_to_name', 'created_by', 'created_by_name',
                 'status', 'priority', 'complexity', 'start_date', 'end_date', 'due_date', 'estimated_hours', 'actual_hours',
                 'is_overdue', 'days_until_due', 'time_spent', 'comments_count', 'attachments_count',
                 'is_active', 'created_at', 'updated_at', 'completed_at')
        read_only_fields = ('id', 'created_at', 'updated_at', 'completed_at')
    
    def get_time_spent(self, obj):
        return obj.get_time_spent()
    
    def get_comments_count(self, obj):
        return obj.comments.count()
    
    def get_attachments_count(self, obj):
        return obj.attachments.count()
    
    def validate_due_date(self, value):
        if value and value.date() < serializers.DateTimeField().to_internal_value(serializers.DateTimeField().to_representation(serializers.DateTimeField().context.get('now', serializers.DateTimeField().context.get('now')))).date():
            raise serializers.ValidationError("Due date cannot be in the past")
        return value


class TaskCreateSerializer(serializers.ModelSerializer):
    """Serializer for creating tasks"""
    
    class Meta:
        model = Task
        fields = ('id', 'title', 'description', 'project', 'category', 'assigned_to',
                 'priority', 'complexity', 'start_date', 'end_date', 'due_date', 'estimated_hours')
        read_only_fields = ('id',)
    
    def create(self, validated_data):
        validated_data['created_by'] = self.context['request'].user
        return super().create(validated_data)


class TaskUpdateSerializer(serializers.ModelSerializer):
    """Serializer for updating tasks"""
    
    class Meta:
        model = Task
        fields = ('title', 'description', 'category', 'assigned_to', 'status',
                 'priority', 'complexity', 'start_date', 'end_date', 'due_date', 'estimated_hours', 'actual_hours')
    
    def update(self, instance, validated_data):
        # Track status changes for history
        if 'status' in validated_data and validated_data['status'] != instance.status:
            TaskHistory.objects.create(
                task=instance,
                user=self.context['request'].user,
                action='status_changed',
                field_name='status',
                old_value=instance.status,
                new_value=validated_data['status']
            )
        return super().update(instance, validated_data)


class TaskCommentSerializer(serializers.ModelSerializer):
    """Serializer for task comments"""
    
    user_name = serializers.CharField(source='user.full_name', read_only=True)
    user_role = serializers.CharField(source='user.role', read_only=True)
    
    class Meta:
        model = TaskComment
        fields = ('id', 'task', 'user', 'user_name', 'user_role', 'content', 'created_at', 'updated_at')
        read_only_fields = ('id', 'user', 'created_at', 'updated_at')
    
    def create(self, validated_data):
        validated_data['user'] = self.context['request'].user
        return super().create(validated_data)


class TaskAttachmentSerializer(serializers.ModelSerializer):
    """Serializer for task attachments"""
    
    uploaded_by_name = serializers.CharField(source='uploaded_by.full_name', read_only=True)
    
    class Meta:
        model = TaskAttachment
        fields = ('id', 'task', 'uploaded_by', 'uploaded_by_name', 'file', 'filename',
                 'file_size', 'uploaded_at')
        read_only_fields = ('id', 'uploaded_by', 'filename', 'file_size', 'uploaded_at')
    
    def create(self, validated_data):
        file = validated_data['file']
        validated_data['uploaded_by'] = self.context['request'].user
        validated_data['filename'] = file.name
        validated_data['file_size'] = file.size
        return super().create(validated_data)


class TimeEntrySerializer(serializers.ModelSerializer):
    """Serializer for time entries"""
    
    user_name = serializers.CharField(source='user.full_name', read_only=True)
    task_title = serializers.CharField(source='task.title', read_only=True)
    
    class Meta:
        model = TimeEntry
        fields = ('id', 'task', 'task_title', 'user', 'user_name', 'hours', 'description', 'date', 'created_at')
        read_only_fields = ('id', 'user', 'created_at')
    
    def create(self, validated_data):
        validated_data['user'] = self.context['request'].user
        return super().create(validated_data)


class TimeEntryCreateSerializer(serializers.ModelSerializer):
    """Serializer for creating time entries"""
    
    class Meta:
        model = TimeEntry
        fields = ('task', 'hours', 'description', 'date')
    
    def create(self, validated_data):
        validated_data['user'] = self.context['request'].user
        return super().create(validated_data)


class TaskHistorySerializer(serializers.ModelSerializer):
    """Serializer for task history"""
    
    user_name = serializers.CharField(source='user.full_name', read_only=True)
    
    class Meta:
        model = TaskHistory
        fields = ('id', 'task', 'user', 'user_name', 'action', 'field_name',
                 'old_value', 'new_value', 'timestamp')
        read_only_fields = ('id', 'timestamp')


class TaskListSerializer(serializers.ModelSerializer):
    """Simplified serializer for task lists"""
    
    assigned_to_name = serializers.CharField(source='assigned_to.full_name', read_only=True)
    project_name = serializers.CharField(source='project.name', read_only=True)
    category_name = serializers.CharField(source='category.name', read_only=True)
    is_overdue = serializers.ReadOnlyField()
    
    class Meta:
        model = Task
        fields = ('id', 'title', 'project_name', 'assigned_to_name', 'category_name',
                 'status', 'priority', 'due_date', 'is_overdue', 'created_at')
