from rest_framework import status, generics, permissions, filters
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response
from django_filters.rest_framework import DjangoFilterBackend
from django.db.models import Q
from django.utils import timezone
from accounts.models import User, Project
from .models import TaskCategory, Task, TaskComment, TaskAttachment, TimeEntry, TaskHistory
from .serializers import (
    TaskCategorySerializer, TaskSerializer, TaskCreateSerializer, TaskUpdateSerializer,
    TaskCommentSerializer, TaskAttachmentSerializer, TimeEntrySerializer, 
    TimeEntryCreateSerializer, TaskHistorySerializer, TaskListSerializer
)


class TaskCategoryListView(generics.ListCreateAPIView):
    """List and create task categories"""
    
    queryset = TaskCategory.objects.all()
    serializer_class = TaskCategorySerializer
    permission_classes = [permissions.IsAuthenticated]
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ['name', 'description']
    ordering_fields = ['name', 'created_at']
    ordering = ['name']


class TaskCategoryDetailView(generics.RetrieveUpdateDestroyAPIView):
    """Task category detail management"""
    
    queryset = TaskCategory.objects.all()
    serializer_class = TaskCategorySerializer
    permission_classes = [permissions.IsAuthenticated]


class TaskListView(generics.ListCreateAPIView):
    """List and create tasks"""
    
    permission_classes = [permissions.IsAuthenticated]
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    filterset_fields = ['status', 'priority', 'complexity', 'project', 'assigned_to', 'category']
    search_fields = ['title', 'description']
    ordering_fields = ['created_at', 'due_date', 'priority', 'status']
    ordering = ['-created_at']
    
    def get_serializer_class(self):
        if self.request.method == 'POST':
            return TaskCreateSerializer
        return TaskSerializer
    
    def get_queryset(self):
        user = self.request.user
        if user.is_scrum_master():
            # Scrum masters can see all tasks in their projects
            return Task.objects.filter(project__scrum_master=user).select_related(
                'project', 'assigned_to', 'created_by', 'category'
            )
        else:
            # Employees can see tasks assigned to them or in their projects
            return Task.objects.filter(
                Q(assigned_to=user) | Q(project__team_members=user)
            ).select_related('project', 'assigned_to', 'created_by', 'category')
    
    def perform_create(self, serializer):
        task = serializer.save()
        
        # Create activity log
        from accounts.models import UserActivity
        UserActivity.objects.create(
            user=self.request.user,
            activity_type='task_created',
            description=f'Task "{task.title}" created',
            metadata={'task_id': task.id, 'project_id': task.project.id}
        )
        
        # Create task history
        TaskHistory.objects.create(
            task=task,
            user=self.request.user,
            action='created'
        )


class TaskDetailView(generics.RetrieveUpdateDestroyAPIView):
    """Task detail management"""
    
    permission_classes = [permissions.IsAuthenticated]
    
    def get_serializer_class(self):
        if self.request.method in ['PUT', 'PATCH']:
            return TaskUpdateSerializer
        return TaskSerializer
    
    def get_queryset(self):
        user = self.request.user
        if user.is_scrum_master():
            return Task.objects.filter(project__scrum_master=user)
        else:
            return Task.objects.filter(
                Q(assigned_to=user) | Q(project__team_members=user)
            )
    
    def update(self, request, *args, **kwargs):
        task = self.get_object()
        old_status = task.status
        
        response = super().update(request, *args, **kwargs)
        
        # Create activity log for status changes
        if 'status' in request.data and request.data['status'] != old_status:
            from accounts.models import UserActivity
            UserActivity.objects.create(
                user=request.user,
                activity_type='task_status_changed',
                description=f'Task "{task.title}" status changed from {old_status} to {task.status}',
                metadata={'task_id': task.id, 'old_status': old_status, 'new_status': task.status}
            )
        
        return response


class TaskCommentListView(generics.ListCreateAPIView):
    """List and create task comments"""
    
    serializer_class = TaskCommentSerializer
    permission_classes = [permissions.IsAuthenticated]
    ordering = ['created_at']
    
    def get_queryset(self):
        task_id = self.kwargs['task_id']
        return TaskComment.objects.filter(task_id=task_id)
    
    def perform_create(self, serializer):
        task_id = self.kwargs['task_id']
        comment = serializer.save(task_id=task_id)
        
        # Create activity log
        from accounts.models import UserActivity
        UserActivity.objects.create(
            user=self.request.user,
            activity_type='task_comment_added',
            description=f'Comment added to task "{comment.task.title}"',
            metadata={'task_id': comment.task.id, 'comment_id': comment.id}
        )


class TaskAttachmentListView(generics.ListCreateAPIView):
    """List and create task attachments"""
    
    serializer_class = TaskAttachmentSerializer
    permission_classes = [permissions.IsAuthenticated]
    ordering = ['-uploaded_at']
    
    def get_queryset(self):
        task_id = self.kwargs['task_id']
        return TaskAttachment.objects.filter(task_id=task_id)
    
    def perform_create(self, serializer):
        task_id = self.kwargs['task_id']
        attachment = serializer.save(task_id=task_id)
        
        # Create activity log
        from accounts.models import UserActivity
        UserActivity.objects.create(
            user=self.request.user,
            activity_type='task_attachment_added',
            description=f'Attachment "{attachment.filename}" added to task "{attachment.task.title}"',
            metadata={'task_id': attachment.task.id, 'attachment_id': attachment.id}
        )


class TimeEntryListView(generics.ListCreateAPIView):
    """List and create time entries"""
    
    permission_classes = [permissions.IsAuthenticated]
    filter_backends = [DjangoFilterBackend, filters.OrderingFilter]
    filterset_fields = ['task', 'date']
    ordering_fields = ['date', 'created_at']
    ordering = ['-date', '-created_at']
    
    def get_serializer_class(self):
        if self.request.method == 'POST':
            return TimeEntryCreateSerializer
        return TimeEntrySerializer
    
    def get_queryset(self):
        user = self.request.user
        if user.is_scrum_master():
            # Scrum masters can see all time entries in their projects
            return TimeEntry.objects.filter(task__project__scrum_master=user)
        else:
            # Employees can only see their own time entries
            return TimeEntry.objects.filter(user=user)
    
    def perform_create(self, serializer):
        time_entry = serializer.save()
        
        # Update task actual hours
        task = time_entry.task
        task.actual_hours = task.get_time_spent()
        task.save()
        
        # Create activity log
        from accounts.models import UserActivity
        UserActivity.objects.create(
            user=self.request.user,
            activity_type='time_entry_added',
            description=f'Time entry of {time_entry.hours}h added to task "{task.title}"',
            metadata={'task_id': task.id, 'time_entry_id': time_entry.id, 'hours': float(time_entry.hours)}
        )


class TaskHistoryListView(generics.ListAPIView):
    """List task history"""
    
    serializer_class = TaskHistorySerializer
    permission_classes = [permissions.IsAuthenticated]
    ordering = ['-timestamp']
    
    def get_queryset(self):
        task_id = self.kwargs['task_id']
        return TaskHistory.objects.filter(task_id=task_id)


@api_view(['GET'])
@permission_classes([permissions.IsAuthenticated])
def task_stats_view(request, task_id):
    """Get task statistics"""
    
    try:
        task = Task.objects.get(id=task_id)
        
        # Check permissions
        user = request.user
        if not (user.is_scrum_master() and task.project.scrum_master == user) and \
           not (user.is_employee() and (task.assigned_to == user or user in task.project.team_members.all())):
            return Response({'error': 'Permission denied'}, status=status.HTTP_403_FORBIDDEN)
        
        stats = {
            'task_id': task.id,
            'title': task.title,
            'status': task.status,
            'time_spent': task.get_time_spent(),
            'estimated_hours': task.estimated_hours,
            'actual_hours': task.actual_hours,
            'comments_count': task.comments.count(),
            'attachments_count': task.attachments.count(),
            'is_overdue': task.is_overdue,
            'days_until_due': task.days_until_due,
            'created_at': task.created_at,
            'updated_at': task.updated_at,
            'completed_at': task.completed_at,
        }
        
        return Response(stats)
    
    except Task.DoesNotExist:
        return Response({'error': 'Task not found'}, status=status.HTTP_404_NOT_FOUND)


@api_view(['POST'])
@permission_classes([permissions.IsAuthenticated])
def bulk_task_update_view(request):
    """Bulk update tasks"""
    
    task_ids = request.data.get('task_ids', [])
    updates = request.data.get('updates', {})
    
    if not task_ids or not updates:
        return Response({'error': 'task_ids and updates are required'}, status=status.HTTP_400_BAD_REQUEST)
    
    user = request.user
    updated_tasks = []
    
    for task_id in task_ids:
        try:
            task = Task.objects.get(id=task_id)
            
            # Check permissions
            if not (user.is_scrum_master() and task.project.scrum_master == user) and \
               not (user.is_employee() and task.assigned_to == user):
                continue
            
            # Update task
            for field, value in updates.items():
                if hasattr(task, field):
                    setattr(task, field, value)
            
            task.save()
            updated_tasks.append(task)
            
        except Task.DoesNotExist:
            continue
    
    return Response({
        'message': f'{len(updated_tasks)} tasks updated successfully',
        'updated_tasks': [task.id for task in updated_tasks]
    })