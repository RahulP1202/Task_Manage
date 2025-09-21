from django.urls import path
from . import views

urlpatterns = [
    # Dashboard and overview
    path('dashboard/', views.dashboard_metrics_view, name='analytics-dashboard'),
    path('snapshots/', views.AnalyticsSnapshotListView.as_view(), name='analytics-snapshots'),
    path('snapshots/generate/', views.generate_analytics_snapshot_view, name='generate-snapshot'),
    
    # Trends and insights
    path('trends/tasks/', views.TaskTrendsView.as_view(), name='task-trends'),
    path('trends/projects/', views.ProjectProgressView.as_view(), name='project-progress'),
    path('insights/productivity/', views.ProductivityInsightsView.as_view(), name='productivity-insights'),
    
    # Team performance (scrum masters only)
    path('team/performance/', views.TeamPerformanceView.as_view(), name='team-performance'),
    
    # Alerts
    path('alerts/', views.analytics_alerts_view, name='analytics-alerts'),
    path('alerts/<int:alert_id>/read/', views.mark_alert_read_view, name='mark-alert-read'),
]
