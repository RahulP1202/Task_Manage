from django.urls import path
from . import views

urlpatterns = [
    # Task categories
    path('categories/', views.TaskCategoryListView.as_view(), name='category-list'),
    path('categories/<int:pk>/', views.TaskCategoryDetailView.as_view(), name='category-detail'),
    
    # Tasks
    path('', views.TaskListView.as_view(), name='task-list'),
    path('<int:pk>/', views.TaskDetailView.as_view(), name='task-detail'),
    path('<int:pk>/stats/', views.task_stats_view, name='task-stats'),
    path('bulk-update/', views.bulk_task_update_view, name='bulk-task-update'),
    
    # Task comments
    path('<int:task_id>/comments/', views.TaskCommentListView.as_view(), name='task-comments'),
    
    # Task attachments
    path('<int:task_id>/attachments/', views.TaskAttachmentListView.as_view(), name='task-attachments'),
    
    # Time tracking
    path('time-entries/', views.TimeEntryListView.as_view(), name='time-entry-list'),
    
    # Task history
    path('<int:task_id>/history/', views.TaskHistoryListView.as_view(), name='task-history'),
]
