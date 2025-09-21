from rest_framework import status, generics, permissions
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response
from rest_framework_simplejwt.tokens import RefreshToken
from django.contrib.auth import authenticate
from django.db.models import Q
from django.utils import timezone
from .models import User, Project, UserActivity
from .serializers import (
    UserRegistrationSerializer, UserLoginSerializer, UserSerializer, 
    UserUpdateSerializer, ProjectSerializer, ProjectCreateSerializer, 
    ProjectUpdateSerializer, UserActivitySerializer
)


class UserRegistrationView(generics.CreateAPIView):
    """User registration endpoint"""
    
    queryset = User.objects.all()
    serializer_class = UserRegistrationSerializer
    permission_classes = [permissions.AllowAny]
    
    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        
        # Create activity log
        UserActivity.objects.create(
            user=user,
            activity_type='user_registered',
            description=f'User {user.full_name} registered successfully'
        )
        
        # Generate JWT tokens
        refresh = RefreshToken.for_user(user)
        
        return Response({
            'user': UserSerializer(user).data,
            'tokens': {
                'refresh': str(refresh),
                'access': str(refresh.access_token),
            }
        }, status=status.HTTP_201_CREATED)


@api_view(['POST'])
@permission_classes([permissions.AllowAny])
def login_view(request):
    """User login endpoint"""
    
    serializer = UserLoginSerializer(data=request.data)
    if serializer.is_valid():
        user = serializer.validated_data['user']
        
        # Create activity log
        UserActivity.objects.create(
            user=user,
            activity_type='user_login',
            description=f'User {user.full_name} logged in'
        )
        
        # Generate JWT tokens
        refresh = RefreshToken.for_user(user)
        
        return Response({
            'user': UserSerializer(user).data,
            'tokens': {
                'refresh': str(refresh),
                'access': str(refresh.access_token),
            }
        })
    
    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class UserProfileView(generics.RetrieveUpdateAPIView):
    """User profile management"""
    
    serializer_class = UserSerializer
    permission_classes = [permissions.IsAuthenticated]
    
    def get_object(self):
        return self.request.user
    
    def update(self, request, *args, **kwargs):
        serializer = UserUpdateSerializer(request.user, data=request.data, partial=True)
        if serializer.is_valid():
            user = serializer.save()
            
            # Create activity log
            UserActivity.objects.create(
                user=user,
                activity_type='profile_updated',
                description=f'User {user.full_name} updated their profile'
            )
            
            return Response(UserSerializer(user).data)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class UserListView(generics.ListAPIView):
    """List all users (for scrum masters)"""
    
    serializer_class = UserSerializer
    permission_classes = [permissions.IsAuthenticated]
    
    def get_queryset(self):
        user = self.request.user
        if user.is_scrum_master():
            return User.objects.filter(is_active=True).order_by('-created_at')
        else:
            # Employees can only see users in their projects
            return User.objects.filter(
                Q(projects__in=user.projects.all()) | Q(id=user.id)
            ).distinct().order_by('-created_at')


class ProjectListView(generics.ListCreateAPIView):
    """List and create projects"""
    
    permission_classes = [permissions.IsAuthenticated]
    
    def get_serializer_class(self):
        if self.request.method == 'POST':
            return ProjectCreateSerializer
        return ProjectSerializer
    
    def get_queryset(self):
        user = self.request.user
        if user.is_scrum_master():
            return Project.objects.filter(scrum_master=user).order_by('-created_at')
        else:
            return Project.objects.filter(team_members=user).order_by('-created_at')
    
    def perform_create(self, serializer):
        # Check if user is a scrum master
        if not self.request.user.is_scrum_master():
            from rest_framework.exceptions import PermissionDenied
            raise PermissionDenied("Only scrum masters can create projects")
        
        project = serializer.save(scrum_master=self.request.user)
        
        # Create activity log
        UserActivity.objects.create(
            user=self.request.user,
            activity_type='project_created',
            description=f'Project {project.name} created',
            metadata={'project_id': project.id}
        )


class ProjectDetailView(generics.RetrieveUpdateDestroyAPIView):
    """Project detail management"""
    
    permission_classes = [permissions.IsAuthenticated]
    
    def get_serializer_class(self):
        if self.request.method in ['PUT', 'PATCH']:
            return ProjectUpdateSerializer
        return ProjectSerializer
    
    def get_queryset(self):
        user = self.request.user
        if user.is_scrum_master():
            return Project.objects.filter(scrum_master=user)
        else:
            return Project.objects.filter(team_members=user)
    
    def perform_update(self, serializer):
        project = serializer.save()
        
        # Create activity log
        UserActivity.objects.create(
            user=self.request.user,
            activity_type='project_updated',
            description=f'Project {project.name} updated',
            metadata={'project_id': project.id}
        )
    
    def perform_destroy(self, instance):
        # Create activity log before deletion
        UserActivity.objects.create(
            user=self.request.user,
            activity_type='project_deleted',
            description=f'Project {instance.name} deleted',
            metadata={'project_id': instance.id}
        )
        instance.delete()
    
    def update(self, request, *args, **kwargs):
        project = self.get_object()
        
        # Create activity log
        UserActivity.objects.create(
            user=request.user,
            activity_type='project_updated',
            description=f'Project {project.name} updated',
            metadata={'project_id': project.id}
        )
        
        return super().update(request, *args, **kwargs)
    
    def destroy(self, request, *args, **kwargs):
        project = self.get_object()
        
        # Create activity log
        UserActivity.objects.create(
            user=request.user,
            activity_type='project_deleted',
            description=f'Project {project.name} deleted',
            metadata={'project_id': project.id}
        )
        
        return super().destroy(request, *args, **kwargs)


class UserActivityListView(generics.ListAPIView):
    """List user activities"""
    
    serializer_class = UserActivitySerializer
    permission_classes = [permissions.IsAuthenticated]
    
    def get_queryset(self):
        user = self.request.user
        if user.is_scrum_master():
            # Scrum masters can see all activities in their projects
            project_ids = Project.objects.filter(scrum_master=user).values_list('id', flat=True)
            return UserActivity.objects.filter(
                Q(user=user) | Q(metadata__project_id__in=project_ids)
            ).order_by('-timestamp')
        else:
            # Employees can only see their own activities
            return UserActivity.objects.filter(user=user).order_by('-timestamp')


@api_view(['GET'])
@permission_classes([permissions.IsAuthenticated])
def user_stats_view(request):
    """Get user statistics"""
    
    user = request.user
    
    stats = {
        'total_projects': user.projects.count() if user.is_employee() else user.managed_projects.count(),
        'total_tasks': user.assigned_tasks.count(),
        'completed_tasks': user.assigned_tasks.filter(status='done').count(),
        'overdue_tasks': user.assigned_tasks.filter(
            due_date__lt=timezone.now(),
            status__in=['todo', 'in_progress', 'review']
        ).count(),
        'recent_activities': UserActivity.objects.filter(user=user)[:5].count(),
    }
    
    return Response(stats)


@api_view(['GET'])
@permission_classes([permissions.IsAuthenticated])
def dashboard_overview_view(request):
    """Get comprehensive dashboard data"""
    
    user = request.user
    
    # Import Task model here to avoid circular imports
    from tasks.models import Task
    
    # Get all tasks for the user
    if user.is_scrum_master():
        # Scrum masters can see all tasks in their projects
        user_tasks = Task.objects.filter(project__scrum_master=user)
    else:
        # Employees can see tasks assigned to them
        user_tasks = Task.objects.filter(assigned_to=user)
    
    # Calculate task statistics
    total_tasks = user_tasks.count()
    completed_tasks = user_tasks.filter(status='done').count()
    in_progress_tasks = user_tasks.filter(status='in_progress').count()
    todo_tasks = user_tasks.filter(status='todo').count()
    review_tasks = user_tasks.filter(status='review').count()
    overdue_tasks = user_tasks.filter(
        due_date__lt=timezone.now(),
        status__in=['todo', 'in_progress', 'review']
    ).count()
    
    # Calculate completion rate
    task_completion_rate = (completed_tasks / total_tasks * 100) if total_tasks > 0 else 0
    
    # Get project statistics
    if user.is_scrum_master():
        user_projects = Project.objects.filter(scrum_master=user)
        total_projects = user_projects.count()
    else:
        user_projects = Project.objects.filter(team_members=user)
        total_projects = user_projects.count()
    
    # Get recent tasks (last 5)
    recent_tasks = user_tasks.order_by('-created_at')[:5]
    
    # Get recent activities
    recent_activities = UserActivity.objects.filter(user=user).order_by('-timestamp')[:5]
    
    # Get upcoming tasks (due in next 7 days)
    from datetime import timedelta
    upcoming_date = timezone.now() + timedelta(days=7)
    upcoming_tasks = user_tasks.filter(
        due_date__lte=upcoming_date,
        due_date__gte=timezone.now(),
        status__in=['todo', 'in_progress']
    ).order_by('due_date')[:5]
    
    # Get running tasks (in progress)
    running_tasks = user_tasks.filter(status='in_progress').order_by('-updated_at')[:5]
    
    # Serialize the data
    from .serializers import UserSerializer, ProjectSerializer
    from tasks.serializers import TaskSerializer
    
    dashboard_data = {
        'analytics': {
            'total_tasks': total_tasks,
            'completed_tasks': completed_tasks,
            'in_progress_tasks': in_progress_tasks,
            'todo_tasks': todo_tasks,
            'review_tasks': review_tasks,
            'overdue_tasks': overdue_tasks,
            'task_completion_rate': round(task_completion_rate, 2),
            'total_projects': total_projects,
        },
        'recent_tasks': TaskSerializer(recent_tasks, many=True).data,
        'upcoming_tasks': TaskSerializer(upcoming_tasks, many=True).data,
        'running_tasks': TaskSerializer(running_tasks, many=True).data,
        'recent_activities': UserActivitySerializer(recent_activities, many=True).data,
        'projects': ProjectSerializer(user_projects, many=True).data,
        'user': UserSerializer(user).data,
    }
    
    return Response(dashboard_data)