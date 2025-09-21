from rest_framework import generics, status, permissions
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.pagination import PageNumberPagination
from django.db.models import Count, Avg, Sum, Q, F
from django.utils import timezone
from datetime import timedelta, datetime, date
from django.db import transaction
import json

from .models import AnalyticsSnapshot, TaskAnalytics, ProjectAnalytics, UserProductivity, AnalyticsAlert
from .serializers import (
    AnalyticsSnapshotSerializer, TaskAnalyticsSerializer, ProjectAnalyticsSerializer,
    UserProductivitySerializer, AnalyticsAlertSerializer, DashboardMetricsSerializer,
    TaskTrendSerializer, ProjectProgressSerializer, TeamPerformanceSerializer,
    ProductivityInsightsSerializer, AnalyticsFilterSerializer, ExportDataSerializer
)
from tasks.models import Task
from accounts.models import Project, User


class NoPagination(PageNumberPagination):
    page_size = None


class AnalyticsSnapshotListView(generics.ListAPIView):
    """List analytics snapshots with filtering"""
    
    serializer_class = AnalyticsSnapshotSerializer
    permission_classes = [permissions.IsAuthenticated]
    
    def get_queryset(self):
        user = self.request.user
        queryset = AnalyticsSnapshot.objects.filter(user=user)
        
        # Date filtering
        start_date = self.request.query_params.get('start_date')
        end_date = self.request.query_params.get('end_date')
        
        if start_date:
            queryset = queryset.filter(date__gte=start_date)
        if end_date:
            queryset = queryset.filter(date__lte=end_date)
        
        return queryset.order_by('-date')


@api_view(['GET'])
@permission_classes([permissions.IsAuthenticated])
def dashboard_metrics_view(request):
    """Get comprehensive dashboard metrics"""
    
    user = request.user
    now = timezone.now()
    
    # Get user's tasks and projects
    if user.is_scrum_master:
        user_tasks = Task.objects.filter(project__scrum_master=user)
        user_projects = Project.objects.filter(scrum_master=user)
        team_members = User.objects.filter(projects__scrum_master=user).distinct()
    else:
        user_tasks = Task.objects.filter(assigned_to=user)
        user_projects = Project.objects.filter(team_members=user)
        team_members = [user]
    
    # Basic metrics
    total_tasks = user_tasks.count()
    completed_tasks = user_tasks.filter(status='done').count()
    in_progress_tasks = user_tasks.filter(status='in_progress').count()
    todo_tasks = user_tasks.filter(status='todo').count()
    review_tasks = user_tasks.filter(status='review').count()
    overdue_tasks = user_tasks.filter(
        due_date__lt=now,
        status__in=['todo', 'in_progress', 'review']
    ).count()
    
    # Project metrics
    total_projects = user_projects.count()
    active_projects = user_projects.filter(status='active').count()
    completed_projects = user_projects.filter(status='completed').count()
    
    # Performance metrics
    task_completion_rate = (completed_tasks / total_tasks * 100) if total_tasks > 0 else 0
    
    # Calculate average task duration
    completed_tasks_with_dates = user_tasks.filter(
        status='done',
        created_at__isnull=False,
        updated_at__isnull=False
    )
    if completed_tasks_with_dates.exists():
        durations = []
        for task in completed_tasks_with_dates:
            duration = (task.updated_at - task.created_at).total_seconds() / 3600  # hours
            durations.append(duration)
        average_task_duration = sum(durations) / len(durations)
    else:
        average_task_duration = 0
    
    # Productivity score calculation
    productivity_score = calculate_productivity_score(user, user_tasks, user_projects)
    
    # Team metrics
    team_size = team_members.count() if hasattr(team_members, 'count') else len(team_members)
    team_productivity = calculate_team_productivity(team_members)
    
    # Trend data (simplified to avoid timeouts)
    daily_completion_trend = []  # Simplified - empty for now
    weekly_productivity_trend = []  # Simplified - empty for now
    monthly_project_progress = []  # Simplified - empty for now
    
    # Recent activity
    recent_tasks = []
    for task in user_tasks.order_by('-updated_at')[:5]:
        recent_tasks.append({
            'id': task.id,
            'title': task.title,
            'status': task.status,
            'priority': task.priority,
            'project_name': task.project.name if task.project else None,
            'updated_at': task.updated_at
        })
    recent_projects = list(user_projects.order_by('-updated_at')[:5].values(
        'id', 'name', 'status', 'updated_at'
    ))
    recent_alerts = list(AnalyticsAlert.objects.filter(user=user).order_by('-created_at')[:5].values(
        'id', 'title', 'alert_type', 'severity', 'created_at'
    ))
    
    metrics_data = {
        'total_tasks': total_tasks,
        'completed_tasks': completed_tasks,
        'in_progress_tasks': in_progress_tasks,
        'todo_tasks': todo_tasks,
        'review_tasks': review_tasks,
        'overdue_tasks': overdue_tasks,
        'total_projects': total_projects,
        'active_projects': active_projects,
        'completed_projects': completed_projects,
        'task_completion_rate': round(task_completion_rate, 2),
        'average_task_duration': round(average_task_duration, 2),
        'productivity_score': round(productivity_score, 2),
        'team_size': team_size,
        'team_productivity': round(team_productivity, 2),
        'daily_completion_trend': daily_completion_trend,
        'weekly_productivity_trend': weekly_productivity_trend,
        'monthly_project_progress': monthly_project_progress,
        'recent_tasks': list(recent_tasks),
        'recent_projects': list(recent_projects),
        'recent_alerts': list(recent_alerts),
    }
    
    serializer = DashboardMetricsSerializer(metrics_data)
    return Response(serializer.data)


class TaskTrendsView(APIView):
    """Get comprehensive task trends and workflow analytics"""
    permission_classes = [permissions.IsAuthenticated]
    pagination_class = NoPagination
    
    def get(self, request):
        user = request.user
        days = int(request.query_params.get('days', 30))
        period = request.query_params.get('period', 'daily')  # daily, weekly, monthly
        
        if user.is_scrum_master:
            user_tasks = Task.objects.filter(project__scrum_master=user)
            user_projects = Project.objects.filter(scrum_master=user)
        else:
            user_tasks = Task.objects.filter(assigned_to=user)
            user_projects = Project.objects.filter(team_members=user)
        
        # Get comprehensive trend data
        trend_data = self.get_comprehensive_trends(user, user_tasks, user_projects, days, period)
        
        return Response(trend_data)
    
    def get_comprehensive_trends(self, user, user_tasks, user_projects, days, period):
        """Generate comprehensive trend analytics"""
        
        from datetime import timedelta
        from django.db.models import Count, Avg, Q
        from django.utils import timezone
        
        end_date = timezone.now().date()
        start_date = end_date - timedelta(days=days)
        
        # 1. Task Completion Trends
        completion_trends = get_task_completion_trends(user_tasks, start_date, end_date, period)
        
        # 2. Workflow Performance Metrics
        workflow_metrics = get_workflow_metrics(user_tasks, user_projects)
        
        # 3. Productivity Insights
        productivity_insights = get_productivity_insights(user, user_tasks, days)
        
        # 4. Team Performance (for scrum masters)
        team_performance = get_team_performance(user, user_tasks, user_projects) if user.is_scrum_master else None
        
        # 5. Project Progress Trends
        project_trends = get_project_progress_trends(user_projects, start_date, end_date)
        
        # 6. Workflow Bottlenecks
        bottlenecks = identify_workflow_bottlenecks(user_tasks)
        
        # 7. Performance Recommendations
        recommendations = generate_performance_recommendations(user_tasks, user_projects, workflow_metrics)
        
        return {
            'period': period,
            'date_range': {
                'start_date': start_date.isoformat(),
                'end_date': end_date.isoformat(),
                'days': days
            },
            'completion_trends': completion_trends,
            'workflow_metrics': workflow_metrics,
            'productivity_insights': productivity_insights,
            'team_performance': team_performance,
            'project_trends': project_trends,
            'bottlenecks': bottlenecks,
            'recommendations': recommendations,
            'summary': generate_trend_summary(completion_trends, workflow_metrics, productivity_insights)
        }


class ProjectProgressView(APIView):
    """Get project progress tracking"""
    permission_classes = [permissions.IsAuthenticated]
    pagination_class = NoPagination
    
    def get(self, request):
        user = request.user
        
        if user.is_scrum_master:
            projects = Project.objects.filter(scrum_master=user)
        else:
            projects = Project.objects.filter(team_members=user)
        
        progress_data = []
        for project in projects:
            total_tasks = project.tasks.count()
            completed_tasks = project.tasks.filter(status='done').count()
            completion_percentage = (completed_tasks / total_tasks * 100) if total_tasks > 0 else 0
            
            # Calculate days remaining
            days_remaining = None
            if project.end_date:
                delta = project.end_date - timezone.now().date()
                days_remaining = delta.days
            
            # Determine if on track
            is_on_track = True
            if project.end_date and days_remaining is not None:
                expected_completion = (timezone.now().date() - project.start_date).days / (project.end_date - project.start_date).days if project.start_date else 0
                is_on_track = completion_percentage >= (expected_completion * 100)
            
            # Calculate risk score
            risk_score = calculate_project_risk_score(project, completion_percentage, days_remaining)
            
            progress_data.append({
                'project_id': project.id,
                'project_name': project.name,
                'completion_percentage': round(completion_percentage, 2),
                'tasks_completed': completed_tasks,
                'tasks_total': total_tasks,
                'days_remaining': days_remaining,
                'is_on_track': is_on_track,
                'risk_score': round(risk_score, 2),
            })
        
        serializer = ProjectProgressSerializer(progress_data, many=True)
        return Response(serializer.data)


class TeamPerformanceView(APIView):
    """Get team performance metrics (scrum masters only)"""
    permission_classes = [permissions.IsAuthenticated]
    pagination_class = NoPagination
    
    def get(self, request):
        user = request.user
        
        if not user.is_scrum_master:
            return Response(
                {'error': 'Only scrum masters can view team performance'},
                status=status.HTTP_403_FORBIDDEN
            )
        
        team_members = User.objects.filter(projects__scrum_master=user).distinct()
        performance_data = []
        
        for member in team_members:
            member_tasks = Task.objects.filter(assigned_to=member)
            tasks_completed = member_tasks.filter(status='done').count()
            tasks_in_progress = member_tasks.filter(status='in_progress').count()
            
            # Get productivity data
            productivity_data = UserProductivity.objects.filter(user=member).order_by('-date').first()
            productivity_score = productivity_data.productivity_score if productivity_data else 0
            efficiency_score = productivity_data.efficiency_score if productivity_data else 0
            quality_score = productivity_data.quality_score if productivity_data else 0
            
            # Get last activity
            last_task = member_tasks.order_by('-updated_at').first()
            last_active = last_task.updated_at if last_task else member.date_joined
            
            performance_data.append({
                'user_id': member.id,
                'user_name': member.full_name,
                'user_email': member.email,
                'tasks_completed': tasks_completed,
                'tasks_in_progress': tasks_in_progress,
                'productivity_score': round(productivity_score, 2),
                'efficiency_score': round(efficiency_score, 2),
                'quality_score': round(quality_score, 2),
                'last_active': last_active,
            })
        
        serializer = TeamPerformanceSerializer(performance_data, many=True)
        return Response(serializer.data)


class ProductivityInsightsView(APIView):
    """Get productivity insights and recommendations"""
    permission_classes = [permissions.IsAuthenticated]
    pagination_class = NoPagination
    
    def get(self, request):
        user = request.user
        days = int(request.query_params.get('days', 30))
        
        # Get productivity data
        productivity_data = UserProductivity.objects.filter(
            user=user,
            date__gte=timezone.now().date() - timedelta(days=days)
        ).order_by('date')
        
        if not productivity_data.exists():
            return Response({
                'peak_hours': [],
                'most_productive_days': [],
                'focus_time_percentage': 0,
                'break_patterns': {},
                'productivity_trends': [],
                'recommendations': ['Start tracking your productivity to get insights!']
            })
        
        # Analyze peak hours
        peak_hours = analyze_peak_hours(productivity_data)
        
        # Analyze productive days
        most_productive_days = analyze_productive_days(productivity_data)
        
        # Calculate focus time
        total_work_hours = sum(p.productive_hours for p in productivity_data)
        total_hours = sum(p.total_work_hours for p in productivity_data)
        focus_time_percentage = (total_work_hours / total_hours * 100) if total_hours > 0 else 0
        
        # Break patterns
        break_patterns = analyze_break_patterns(productivity_data)
        
        # Productivity trends
        productivity_trends = [
            {
                'date': p.date.isoformat(),
                'score': p.productivity_score,
                'efficiency': p.efficiency_score,
                'quality': p.quality_score
            }
            for p in productivity_data
        ]
        
        # Generate recommendations
        recommendations = generate_productivity_recommendations(
            peak_hours, most_productive_days, focus_time_percentage, productivity_trends
        )
        
        insights_data = {
            'peak_hours': peak_hours,
            'most_productive_days': most_productive_days,
            'focus_time_percentage': round(focus_time_percentage, 2),
            'break_patterns': break_patterns,
            'productivity_trends': productivity_trends,
            'recommendations': recommendations,
        }
        
        serializer = ProductivityInsightsSerializer(insights_data)
        return Response(serializer.data)


@api_view(['GET'])
@permission_classes([permissions.IsAuthenticated])
def analytics_alerts_view(request):
    """Get analytics alerts"""
    
    user = request.user
    alerts = AnalyticsAlert.objects.filter(user=user).order_by('-created_at')
    
    # Filter by read status
    unread_only = request.query_params.get('unread_only', 'false').lower() == 'true'
    if unread_only:
        alerts = alerts.filter(is_read=False)
    
    serializer = AnalyticsAlertSerializer(alerts, many=True)
    return Response(serializer.data)


@api_view(['POST'])
@permission_classes([permissions.IsAuthenticated])
def mark_alert_read_view(request, alert_id):
    """Mark an alert as read"""
    
    try:
        alert = AnalyticsAlert.objects.get(id=alert_id, user=request.user)
        alert.is_read = True
        alert.save()
        return Response({'status': 'success'})
    except AnalyticsAlert.DoesNotExist:
        return Response(
            {'error': 'Alert not found'},
            status=status.HTTP_404_NOT_FOUND
        )


@api_view(['POST'])
@permission_classes([permissions.IsAuthenticated])
def generate_analytics_snapshot_view(request):
    """Generate a new analytics snapshot"""
    
    user = request.user
    snapshot_date = request.data.get('date', timezone.now().date())
    
    with transaction.atomic():
        # Create or update snapshot
        snapshot, created = AnalyticsSnapshot.objects.get_or_create(
            user=user,
            date=snapshot_date,
            defaults={}
        )
        
        # Calculate metrics
        if user.is_scrum_master:
            user_tasks = Task.objects.filter(project__scrum_master=user)
            user_projects = Project.objects.filter(scrum_master=user)
        else:
            user_tasks = Task.objects.filter(assigned_to=user)
            user_projects = Project.objects.filter(team_members=user)
        
        # Update snapshot with current metrics
        snapshot.total_tasks = user_tasks.count()
        snapshot.completed_tasks = user_tasks.filter(status='done').count()
        snapshot.in_progress_tasks = user_tasks.filter(status='in_progress').count()
        snapshot.todo_tasks = user_tasks.filter(status='todo').count()
        snapshot.review_tasks = user_tasks.filter(status='review').count()
        snapshot.overdue_tasks = user_tasks.filter(
            due_date__lt=timezone.now(),
            status__in=['todo', 'in_progress', 'review']
    ).count()
    
        snapshot.total_projects = user_projects.count()
        snapshot.active_projects = user_projects.filter(status='active').count()
        snapshot.completed_projects = user_projects.filter(status='completed').count()
        
        snapshot.task_completion_rate = (snapshot.completed_tasks / snapshot.total_tasks * 100) if snapshot.total_tasks > 0 else 0
        snapshot.productivity_score = calculate_productivity_score(user, user_tasks, user_projects)
        
        snapshot.save()
    
    serializer = AnalyticsSnapshotSerializer(snapshot)
    return Response(serializer.data)


# Helper functions

def calculate_productivity_score(user, tasks, projects):
    """Calculate overall productivity score"""
    
    if not tasks.exists():
        return 0
    
    # Task completion rate
    completion_rate = (tasks.filter(status='done').count() / tasks.count()) * 100
    
    # On-time completion rate
    completed_tasks = tasks.filter(status='done')
    on_time_count = 0
    for task in completed_tasks:
        if task.due_date:
            # Convert due_date to date if it's a datetime
            due_date = task.due_date.date() if hasattr(task.due_date, 'date') else task.due_date
            if task.updated_at.date() <= due_date:
                on_time_count += 1
    
    on_time_rate = (on_time_count / completed_tasks.count() * 100) if completed_tasks.exists() else 0
    
    # Project progress (for scrum masters)
    project_score = 0
    if user.is_scrum_master and projects.exists():
        total_progress = 0
        for project in projects:
            project_tasks = project.tasks.all()
            if project_tasks.exists():
                project_completion = (project_tasks.filter(status='done').count() / project_tasks.count()) * 100
                total_progress += project_completion
        project_score = total_progress / projects.count()
    
    # Weighted average
    productivity_score = (completion_rate * 0.4) + (on_time_rate * 0.4) + (project_score * 0.2)
    return min(productivity_score, 100)  # Cap at 100


def calculate_team_productivity(team_members):
    """Calculate team productivity score"""
    
    if not team_members:
        return 0
    
    total_score = 0
    count = 0
    
    for member in team_members:
        productivity_data = UserProductivity.objects.filter(user=member).order_by('-date').first()
        if productivity_data:
            total_score += productivity_data.productivity_score
            count += 1
    
    return total_score / count if count > 0 else 0


def get_daily_completion_trend(tasks, days):
    """Get daily completion trend data"""
    
    end_date = timezone.now().date()
    start_date = end_date - timedelta(days=days-1)
    
    trend_data = []
    current_date = start_date
    
    while current_date <= end_date:
        day_tasks = tasks.filter(created_at__date=current_date)
        day_completed = tasks.filter(
            status='done',
            updated_at__date=current_date
    ).count()
    
        trend_data.append({
            'date': current_date,
            'completed': day_completed,
            'created': day_tasks.count(),
            'in_progress': tasks.filter(
                status='in_progress',
                updated_at__date=current_date
            ).count(),
            'overdue': tasks.filter(
                due_date__lt=current_date,
                status__in=['todo', 'in_progress', 'review']
            ).count(),
        })
        
        current_date += timedelta(days=1)
    
    return trend_data


def get_weekly_productivity_trend(user, weeks):
    """Get weekly productivity trend"""
    
    end_date = timezone.now().date()
    start_date = end_date - timedelta(weeks=weeks)
    
    trend_data = []
    current_date = start_date
    
    while current_date <= end_date:
        week_end = current_date + timedelta(days=6)
        
        week_productivity = UserProductivity.objects.filter(
        user=user,
            date__range=[current_date, week_end]
        ).aggregate(
            avg_productivity=Avg('productivity_score'),
            avg_efficiency=Avg('efficiency_score'),
            avg_quality=Avg('quality_score')
        )
        
        trend_data.append({
            'week_start': current_date,
            'week_end': week_end,
            'productivity': week_productivity['avg_productivity'] or 0,
            'efficiency': week_productivity['avg_efficiency'] or 0,
            'quality': week_productivity['avg_quality'] or 0,
        })
        
        current_date += timedelta(days=7)
    
    return trend_data


def get_monthly_project_progress(projects, months):
    """Get monthly project progress"""
    
    end_date = timezone.now().date()
    start_date = end_date - timedelta(days=months*30)
    
    progress_data = []
    current_date = start_date
    
    while current_date <= end_date:
        month_end = current_date + timedelta(days=30)
        
        month_projects = projects.filter(
            created_at__date__range=[current_date, month_end]
        )
        
        total_progress = 0
        for project in month_projects:
            project_tasks = project.tasks.all()
            if project_tasks.exists():
                completion = (project_tasks.filter(status='done').count() / project_tasks.count()) * 100
                total_progress += completion
        
        avg_progress = total_progress / month_projects.count() if month_projects.exists() else 0
        
        progress_data.append({
            'month': current_date.strftime('%Y-%m'),
            'projects_count': month_projects.count(),
            'average_progress': round(avg_progress, 2),
        })
        
        current_date += timedelta(days=30)
    
    return progress_data


def calculate_project_risk_score(project, completion_percentage, days_remaining):
    """Calculate project risk score"""
    
    risk_score = 0
    
    # Time risk
    if days_remaining is not None:
        if days_remaining < 0:
            risk_score += 50  # Overdue
        elif days_remaining < 7:
            risk_score += 30  # Less than a week
        elif days_remaining < 30:
            risk_score += 15  # Less than a month
    
    # Progress risk
    if completion_percentage < 25:
        risk_score += 30
    elif completion_percentage < 50:
        risk_score += 20
    elif completion_percentage < 75:
        risk_score += 10
    
    # Team size risk
    team_size = project.team_members.count()
    if team_size == 0:
        risk_score += 25
    elif team_size > 10:
        risk_score += 15
    
    return min(risk_score, 100)  # Cap at 100


def analyze_peak_hours(productivity_data):
    """Analyze peak productivity hours"""
    
    hour_scores = {}
    
    for data in productivity_data:
        if data.peak_productivity_hour is not None:
            hour = data.peak_productivity_hour
            if hour not in hour_scores:
                hour_scores[hour] = []
            hour_scores[hour].append(data.productivity_score)
    
    # Calculate average productivity for each hour
    peak_hours = []
    for hour, scores in hour_scores.items():
        avg_score = sum(scores) / len(scores)
        peak_hours.append({
            'hour': hour,
            'productivity_score': round(avg_score, 2),
            'frequency': len(scores)
        })
    
    # Sort by productivity score
    peak_hours.sort(key=lambda x: x['productivity_score'], reverse=True)
    return peak_hours[:5]  # Top 5 hours


def analyze_productive_days(productivity_data):
    """Analyze most productive days of the week"""
    
    day_scores = {}
    day_names = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
    
    for data in productivity_data:
        if data.most_productive_day:
            day = data.most_productive_day
            if day not in day_scores:
                day_scores[day] = []
            day_scores[day].append(data.productivity_score)
    
    # Calculate average productivity for each day
    productive_days = []
    for day, scores in day_scores.items():
        avg_score = sum(scores) / len(scores)
        productive_days.append({
            'day': day,
            'productivity_score': round(avg_score, 2),
            'frequency': len(scores)
        })
    
    # Sort by productivity score
    productive_days.sort(key=lambda x: x['productivity_score'], reverse=True)
    return productive_days


def analyze_break_patterns(productivity_data):
    """Analyze break time patterns"""
    
    total_break_time = sum(data.break_time for data in productivity_data)
    total_work_time = sum(data.total_work_hours for data in productivity_data)
    
    avg_break_time = total_break_time / len(productivity_data) if productivity_data else 0
    break_percentage = (total_break_time / total_work_time * 100) if total_work_time > 0 else 0
    
    return {
        'average_break_time': round(avg_break_time, 2),
        'break_percentage': round(break_percentage, 2),
        'total_break_time': round(total_break_time, 2),
        'total_work_time': round(total_work_time, 2),
    }


def generate_productivity_recommendations(peak_hours, productive_days, focus_time, trends):
    """Generate productivity recommendations"""
    
    recommendations = []
    
    # Peak hours recommendations
    if peak_hours:
        best_hour = peak_hours[0]['hour']
        recommendations.append(f"Schedule your most important tasks around {best_hour}:00 for maximum productivity.")
    
    # Productive days recommendations
    if productive_days:
        best_day = productive_days[0]['day']
        recommendations.append(f"Plan your most challenging work on {best_day}s when you're most productive.")
    
    # Focus time recommendations
    if focus_time < 60:
        recommendations.append("Consider reducing distractions to increase your focus time percentage.")
    elif focus_time > 90:
        recommendations.append("Great focus time! Consider taking more breaks to maintain this level.")
    
    # Trend-based recommendations
    if len(trends) >= 7:
        recent_avg = sum(t['score'] for t in trends[-7:]) / 7
        older_avg = sum(t['score'] for t in trends[:7]) / 7 if len(trends) >= 14 else recent_avg
        
        if recent_avg > older_avg:
            recommendations.append("Your productivity is trending upward! Keep up the great work!")
        elif recent_avg < older_avg:
            recommendations.append("Your productivity has declined recently. Consider reviewing your work habits.")
    
    # General recommendations
    if not recommendations:
        recommendations.append("Track your productivity for a few more days to get personalized insights.")
    
    return recommendations


# TaskTrendsView Helper Methods
def get_task_completion_trends(user_tasks, start_date, end_date, period):
    """Get detailed task completion trends"""
    
    from datetime import timedelta
    from django.db.models import Count, Q
    from django.utils import timezone
    
    trends = []
    current_date = start_date
    
    while current_date <= end_date:
        if period == 'daily':
            next_date = current_date + timedelta(days=1)
            period_label = current_date.strftime('%Y-%m-%d')
        elif period == 'weekly':
            next_date = current_date + timedelta(days=7)
            period_label = f"Week of {current_date.strftime('%Y-%m-%d')}"
        else:  # monthly
            if current_date.month == 12:
                next_date = current_date.replace(year=current_date.year + 1, month=1, day=1)
            else:
                next_date = current_date.replace(month=current_date.month + 1, day=1)
            period_label = current_date.strftime('%Y-%m')
        
        # Task counts for this period
        period_tasks = user_tasks.filter(
            created_at__date__gte=current_date,
            created_at__date__lt=next_date
        )
        
        completed_tasks = period_tasks.filter(status='done')
        in_progress_tasks = period_tasks.filter(status='in_progress')
        todo_tasks = period_tasks.filter(status='todo')
        review_tasks = period_tasks.filter(status='review')
        
        # Calculate completion rate
        total_tasks = period_tasks.count()
        completion_rate = (completed_tasks.count() / total_tasks * 100) if total_tasks > 0 else 0
        
        # Calculate average completion time
        avg_completion_time = calculate_avg_completion_time(completed_tasks)
        
        trends.append({
            'period': period_label,
            'date': current_date.isoformat(),
            'total_tasks': total_tasks,
            'completed_tasks': completed_tasks.count(),
            'in_progress_tasks': in_progress_tasks.count(),
            'todo_tasks': todo_tasks.count(),
            'review_tasks': review_tasks.count(),
            'completion_rate': round(completion_rate, 2),
            'avg_completion_time_hours': round(avg_completion_time, 2),
            'productivity_score': calculate_period_productivity(period_tasks)
        })
        
        if period == 'daily':
            current_date += timedelta(days=1)
        elif period == 'weekly':
            current_date += timedelta(days=7)
        else:  # monthly
            current_date = next_date
    
    return trends


def get_workflow_metrics(user_tasks, user_projects):
    """Get comprehensive workflow performance metrics"""
    
    from django.db.models import Avg, Count, Q
    from datetime import timedelta
    from django.utils import timezone
    
    # Task flow metrics
    total_tasks = user_tasks.count()
    completed_tasks = user_tasks.filter(status='done').count()
    
    # Status distribution
    status_distribution = {
        'todo': user_tasks.filter(status='todo').count(),
        'in_progress': user_tasks.filter(status='in_progress').count(),
        'review': user_tasks.filter(status='review').count(),
        'done': completed_tasks
    }
    
    # Time-based metrics
    avg_completion_time = calculate_avg_completion_time(user_tasks.filter(status='done'))
    avg_time_in_progress = calculate_avg_time_in_status(user_tasks, 'in_progress')
    avg_time_in_review = calculate_avg_time_in_status(user_tasks, 'review')
    
    # Overdue analysis
    overdue_tasks = user_tasks.filter(
        due_date__lt=timezone.now(),
        status__in=['todo', 'in_progress', 'review']
    ).count()
    
    # Priority distribution
    priority_distribution = {
        'low': user_tasks.filter(priority='low').count(),
        'medium': user_tasks.filter(priority='medium').count(),
        'high': user_tasks.filter(priority='high').count(),
        'urgent': user_tasks.filter(priority='urgent').count()
    }
    
    # Project metrics
    project_metrics = {
        'total_projects': user_projects.count(),
        'active_projects': user_projects.filter(status='active').count(),
        'completed_projects': user_projects.filter(status='completed').count(),
        'avg_tasks_per_project': round(total_tasks / user_projects.count(), 2) if user_projects.count() > 0 else 0
    }
    
    return {
        'task_flow': {
            'total_tasks': total_tasks,
            'completed_tasks': completed_tasks,
            'completion_rate': round((completed_tasks / total_tasks * 100) if total_tasks > 0 else 0, 2),
            'status_distribution': status_distribution,
            'priority_distribution': priority_distribution
        },
        'time_metrics': {
            'avg_completion_time_hours': round(avg_completion_time, 2),
            'avg_time_in_progress_hours': round(avg_time_in_progress, 2),
            'avg_time_in_review_hours': round(avg_time_in_review, 2),
            'overdue_tasks': overdue_tasks,
            'overdue_rate': round((overdue_tasks / total_tasks * 100) if total_tasks > 0 else 0, 2)
        },
        'project_metrics': project_metrics,
        'efficiency_score': calculate_workflow_efficiency(user_tasks, user_projects)
    }


def calculate_avg_completion_time(completed_tasks):
    """Calculate average completion time in hours"""
    if not completed_tasks.exists():
        return 0
    
    total_time = 0
    count = 0
    
    for task in completed_tasks:
        if task.created_at and task.updated_at:
            time_diff = task.updated_at - task.created_at
            total_time += time_diff.total_seconds() / 3600  # Convert to hours
            count += 1
    
    return total_time / count if count > 0 else 0


def calculate_avg_time_in_status(tasks, status):
    """Calculate average time spent in a specific status"""
    from django.utils import timezone
    
    status_tasks = tasks.filter(status=status)
    if not status_tasks.exists():
        return 0
    
    total_time = 0
    count = 0
    
    for task in status_tasks:
        # This is a simplified calculation - in a real system, you'd track status changes
        if task.updated_at:
            time_diff = timezone.now() - task.updated_at
            total_time += time_diff.total_seconds() / 3600
            count += 1
    
    return total_time / count if count > 0 else 0


def calculate_period_productivity(period_tasks):
    """Calculate productivity score for a specific period"""
    if not period_tasks.exists():
        return 0
    
    completed = period_tasks.filter(status='done').count()
    total = period_tasks.count()
    completion_rate = (completed / total * 100) if total > 0 else 0
    
    # Factor in task complexity and priority
    high_priority_completed = period_tasks.filter(
        status='done',
        priority__in=['high', 'urgent']
    ).count()
    
    complexity_bonus = high_priority_completed * 10
    
    return min(completion_rate + complexity_bonus, 100)


def calculate_workflow_efficiency(user_tasks, user_projects):
    """Calculate overall workflow efficiency score"""
    from django.utils import timezone
    
    if not user_tasks.exists():
        return 0
    
    # Base efficiency from completion rate
    completion_rate = (user_tasks.filter(status='done').count() / user_tasks.count() * 100)
    
    # Penalty for overdue tasks
    overdue_rate = (user_tasks.filter(
        due_date__lt=timezone.now(),
        status__in=['todo', 'in_progress', 'review']
    ).count() / user_tasks.count() * 100)
    
    # Bonus for project completion
    project_completion_bonus = (user_projects.filter(status='completed').count() / user_projects.count() * 10) if user_projects.count() > 0 else 0
    
    efficiency = completion_rate - (overdue_rate * 0.5) + project_completion_bonus
    return max(0, min(efficiency, 100))


def get_productivity_insights(user, user_tasks, days):
    """Get detailed productivity insights"""
    
    from datetime import timedelta
    from django.utils import timezone
    
    end_date = timezone.now().date()
    start_date = end_date - timedelta(days=days)
    
    # Recent productivity data
    recent_tasks = user_tasks.filter(updated_at__date__gte=start_date)
    
    # Daily productivity scores
    daily_scores = []
    current_date = start_date
    
    while current_date <= end_date:
        day_tasks = recent_tasks.filter(updated_at__date=current_date)
        day_score = calculate_daily_productivity_score(day_tasks)
        
        daily_scores.append({
            'date': current_date.isoformat(),
            'productivity_score': day_score,
            'tasks_completed': day_tasks.filter(status='done').count(),
            'tasks_created': day_tasks.filter(created_at__date=current_date).count()
        })
        
        current_date += timedelta(days=1)
    
    # Productivity patterns
    patterns = analyze_productivity_patterns(daily_scores)
    
    return {
        'daily_scores': daily_scores,
        'average_productivity': round(sum(score['productivity_score'] for score in daily_scores) / len(daily_scores), 2) if daily_scores else 0,
        'peak_productivity_day': patterns.get('peak_day'),
        'productivity_trend': patterns.get('trend'),
        'consistency_score': patterns.get('consistency'),
        'recommendations': patterns.get('recommendations', [])
    }


def get_team_performance(user, user_tasks, user_projects):
    """Get team performance metrics (for scrum masters)"""
    
    from django.db.models import Count, Avg
    from accounts.models import User
    from django.db.models import Q
    
    # Get team members
    team_members = User.objects.filter(
        Q(projects__in=user_projects) | Q(managed_projects__in=user_projects)
    ).distinct()
    
    team_performance = []
    
    for member in team_members:
        member_tasks = user_tasks.filter(assigned_to=member)
        member_projects = user_projects.filter(team_members=member)
        
        performance_data = {
            'user_id': member.id,
            'user_name': member.full_name,
            'user_email': member.email,
            'role': member.role,
            'total_tasks': member_tasks.count(),
            'completed_tasks': member_tasks.filter(status='done').count(),
            'completion_rate': round((member_tasks.filter(status='done').count() / member_tasks.count() * 100) if member_tasks.count() > 0 else 0, 2),
            'avg_completion_time': calculate_avg_completion_time(member_tasks.filter(status='done')),
            'active_projects': member_projects.filter(status='active').count(),
            'productivity_score': calculate_member_productivity_score(member_tasks)
        }
        
        team_performance.append(performance_data)
    
    return {
        'team_size': team_members.count(),
        'average_team_productivity': round(sum(member['productivity_score'] for member in team_performance) / len(team_performance), 2) if team_performance else 0,
        'top_performers': sorted(team_performance, key=lambda x: x['productivity_score'], reverse=True)[:3],
        'members': team_performance
    }


def get_project_progress_trends(user_projects, start_date, end_date):
    """Get project progress trends"""
    
    from datetime import timedelta
    
    trends = []
    current_date = start_date
    
    while current_date <= end_date:
        next_date = current_date + timedelta(days=7)  # Weekly intervals
        
        # Projects active during this period
        active_projects = user_projects.filter(
            start_date__lte=current_date,
            end_date__gte=current_date
        )
        
        # Calculate average progress
        total_progress = 0
        for project in active_projects:
            total_progress += project.get_completion_percentage()
        
        avg_progress = round(total_progress / active_projects.count(), 2) if active_projects.count() > 0 else 0
        
        trends.append({
            'date': current_date.isoformat(),
            'active_projects': active_projects.count(),
            'average_progress': avg_progress,
            'completed_projects': user_projects.filter(
                status='completed',
                updated_at__date__gte=current_date,
                updated_at__date__lt=next_date
            ).count()
        })
        
        current_date += timedelta(days=7)
    
    return trends


def identify_workflow_bottlenecks(user_tasks):
    """Identify workflow bottlenecks and inefficiencies"""
    
    from datetime import timedelta
    from django.utils import timezone
    
    bottlenecks = []
    
    # Tasks stuck in review
    stuck_in_review = user_tasks.filter(
        status='review',
        updated_at__lt=timezone.now() - timedelta(days=3)
    ).count()
    
    if stuck_in_review > 0:
        bottlenecks.append({
            'type': 'review_bottleneck',
            'severity': 'high' if stuck_in_review > 5 else 'medium',
            'description': f'{stuck_in_review} tasks stuck in review for more than 3 days',
            'recommendation': 'Review and approve pending tasks or reassign reviewers'
        })
    
    # Long-running in-progress tasks
    long_running = user_tasks.filter(
        status='in_progress',
        updated_at__lt=timezone.now() - timedelta(days=7)
    ).count()
    
    if long_running > 0:
        bottlenecks.append({
            'type': 'long_running_tasks',
            'severity': 'medium',
            'description': f'{long_running} tasks in progress for more than 7 days',
            'recommendation': 'Review task complexity and consider breaking down large tasks'
        })
    
    # High overdue rate
    overdue_rate = (user_tasks.filter(
        due_date__lt=timezone.now(),
        status__in=['todo', 'in_progress', 'review']
    ).count() / user_tasks.count() * 100) if user_tasks.count() > 0 else 0
    
    if overdue_rate > 20:
        bottlenecks.append({
            'type': 'high_overdue_rate',
            'severity': 'high',
            'description': f'{overdue_rate:.1f}% of tasks are overdue',
            'recommendation': 'Review project timelines and task priorities'
        })
    
    return bottlenecks


def generate_performance_recommendations(user_tasks, user_projects, workflow_metrics):
    """Generate actionable performance recommendations"""
    
    recommendations = []
    
    # Completion rate recommendations
    completion_rate = workflow_metrics['task_flow']['completion_rate']
    if completion_rate < 70:
        recommendations.append({
            'category': 'productivity',
            'priority': 'high',
            'title': 'Improve Task Completion Rate',
            'description': f'Current completion rate is {completion_rate}%. Focus on completing existing tasks before starting new ones.',
            'action': 'Review task priorities and break down complex tasks into smaller, manageable pieces'
        })
    
    # Overdue tasks recommendations
    overdue_rate = workflow_metrics['time_metrics']['overdue_rate']
    if overdue_rate > 15:
        recommendations.append({
            'category': 'time_management',
            'priority': 'high',
            'title': 'Address Overdue Tasks',
            'description': f'{overdue_rate:.1f}% of tasks are overdue. This impacts project timelines.',
            'action': 'Review and update due dates, prioritize urgent tasks, and consider task delegation'
        })
    
    # Review bottleneck recommendations
    review_tasks = user_tasks.filter(status='review').count()
    if review_tasks > user_tasks.filter(status='in_progress').count():
        recommendations.append({
            'category': 'workflow',
            'priority': 'medium',
            'title': 'Optimize Review Process',
            'description': f'More tasks in review ({review_tasks}) than in progress. This creates a bottleneck.',
            'action': 'Streamline review process, assign dedicated reviewers, or implement automated checks'
        })
    
    # Project progress recommendations
    active_projects = user_projects.filter(status='active').count()
    if active_projects > 5:
        recommendations.append({
            'category': 'project_management',
            'priority': 'medium',
            'title': 'Focus on Core Projects',
            'description': f'Managing {active_projects} active projects may reduce focus and efficiency.',
            'action': 'Consider consolidating or pausing some projects to focus on high-priority ones'
        })
    
    return recommendations


def generate_trend_summary(completion_trends, workflow_metrics, productivity_insights):
    """Generate a summary of key trends and insights"""
    
    if not completion_trends:
        return {
            'status': 'no_data',
            'message': 'No data available for the selected period'
        }
    
    # Calculate trend direction
    recent_completion = completion_trends[-1]['completion_rate'] if completion_trends else 0
    earlier_completion = completion_trends[0]['completion_rate'] if len(completion_trends) > 1 else recent_completion
    
    trend_direction = 'improving' if recent_completion > earlier_completion else 'declining' if recent_completion < earlier_completion else 'stable'
    
    # Key metrics
    total_tasks = sum(trend['total_tasks'] for trend in completion_trends)
    total_completed = sum(trend['completed_tasks'] for trend in completion_trends)
    avg_productivity = productivity_insights.get('average_productivity', 0)
    
    return {
        'status': 'active',
        'trend_direction': trend_direction,
        'key_metrics': {
            'total_tasks_analyzed': total_tasks,
            'total_completed': total_completed,
            'overall_completion_rate': round((total_completed / total_tasks * 100) if total_tasks > 0 else 0, 2),
            'average_productivity': avg_productivity,
            'workflow_efficiency': workflow_metrics.get('efficiency_score', 0)
        },
        'insights': [
            f"Task completion trend is {trend_direction}",
            f"Overall completion rate: {round((total_completed / total_tasks * 100) if total_tasks > 0 else 0, 2)}%",
            f"Average productivity score: {avg_productivity}",
            f"Workflow efficiency: {workflow_metrics.get('efficiency_score', 0)}%"
        ]
    }


def calculate_daily_productivity_score(day_tasks):
    """Calculate productivity score for a specific day"""
    if not day_tasks.exists():
        return 0
    
    completed = day_tasks.filter(status='done').count()
    created = day_tasks.filter(created_at__date=day_tasks.first().updated_at.date()).count()
    
    # Simple productivity calculation
    if created == 0:
        return completed * 20  # Bonus for completing without creating new tasks
    
    return (completed / created * 100) if created > 0 else 0


def calculate_member_productivity_score(member_tasks):
    """Calculate productivity score for a team member"""
    if not member_tasks.exists():
        return 0
    
    completed = member_tasks.filter(status='done').count()
    total = member_tasks.count()
    completion_rate = (completed / total * 100) if total > 0 else 0
    
    # Factor in task complexity
    high_priority_completed = member_tasks.filter(
        status='done',
        priority__in=['high', 'urgent']
    ).count()
    
    return min(completion_rate + (high_priority_completed * 5), 100)


def analyze_productivity_patterns(daily_scores):
    """Analyze productivity patterns and trends"""
    if not daily_scores:
        return {'trend': 'stable', 'consistency': 0, 'recommendations': []}
    
    scores = [score['productivity_score'] for score in daily_scores]
    
    # Calculate trend
    if len(scores) >= 2:
        recent_avg = sum(scores[-3:]) / min(3, len(scores))
        earlier_avg = sum(scores[:3]) / min(3, len(scores))
        
        if recent_avg > earlier_avg * 1.1:
            trend = 'improving'
        elif recent_avg < earlier_avg * 0.9:
            trend = 'declining'
        else:
            trend = 'stable'
    else:
        trend = 'stable'
    
    # Calculate consistency (lower standard deviation = more consistent)
    mean_score = sum(scores) / len(scores)
    variance = sum((score - mean_score) ** 2 for score in scores) / len(scores)
    std_dev = variance ** 0.5
    consistency = max(0, 100 - (std_dev / mean_score * 100)) if mean_score > 0 else 0
    
    # Find peak day
    peak_day = max(daily_scores, key=lambda x: x['productivity_score'])
    
    # Generate recommendations
    recommendations = []
    if consistency < 70:
        recommendations.append("Work on maintaining consistent daily productivity")
    if trend == 'declining':
        recommendations.append("Focus on completing high-priority tasks first")
    if peak_day['productivity_score'] > mean_score * 1.5:
        recommendations.append(f"Analyze what made {peak_day['date']} particularly productive")
    
    return {
        'trend': trend,
        'consistency': round(consistency, 2),
        'peak_day': peak_day,
        'recommendations': recommendations
    }
