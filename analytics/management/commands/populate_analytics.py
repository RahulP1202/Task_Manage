from django.core.management.base import BaseCommand
from django.utils import timezone
from analytics.models import TaskAnalytics, ProjectAnalytics, AnalyticsSnapshot, UserProductivity
from tasks.models import Task, TimeEntry
from accounts.models import Project, User


class Command(BaseCommand):
    help = 'Populate analytics data for existing tasks and projects'

    def handle(self, *args, **options):
        self.stdout.write('Starting analytics data population...')
        
        # Populate TaskAnalytics
        self.populate_task_analytics()
        
        # Populate ProjectAnalytics
        self.populate_project_analytics()
        
        # Populate AnalyticsSnapshots
        self.populate_analytics_snapshots()
        
        # Populate UserProductivity
        self.populate_user_productivity()
        
        self.stdout.write(
            self.style.SUCCESS('Successfully populated analytics data!')
        )

    def populate_task_analytics(self):
        """Create TaskAnalytics for existing tasks"""
        self.stdout.write('Populating TaskAnalytics...')
        
        tasks = Task.objects.all()
        created_count = 0
        
        for task in tasks:
            task_analytics, created = TaskAnalytics.objects.get_or_create(
                task=task,
                user=task.assigned_to,
                defaults={
                    'estimated_hours': task.estimated_hours,
                    'actual_hours': task.actual_hours,
                    'time_variance': (task.actual_hours or 0) - (task.estimated_hours or 0),
                    'status_changes_count': 1,
                    'last_status_change': task.updated_at,
                    'completion_efficiency': self.calculate_completion_efficiency(task),
                    'priority_accuracy': self.calculate_priority_accuracy(task),
                }
            )
            
            if created:
                created_count += 1
        
        self.stdout.write(f'Created {created_count} TaskAnalytics records')

    def populate_project_analytics(self):
        """Create ProjectAnalytics for existing projects"""
        self.stdout.write('Populating ProjectAnalytics...')
        
        projects = Project.objects.all()
        created_count = 0
        
        for project in projects:
            total_tasks = project.tasks.count()
            completed_tasks = project.tasks.filter(status='done').count()
            completion_percentage = (completed_tasks / total_tasks * 100) if total_tasks > 0 else 0
            
            project_analytics, created = ProjectAnalytics.objects.get_or_create(
                project=project,
                defaults={
                    'total_tasks': total_tasks,
                    'completed_tasks': completed_tasks,
                    'completion_percentage': completion_percentage,
                    'planned_duration': self.calculate_planned_duration(project),
                    'actual_duration': self.calculate_actual_duration(project),
                    'timeline_variance': 0,
                    'planned_budget': project.budget,
                    'actual_budget': project.budget,
                    'budget_variance': 0,
                    'team_size': project.team_members.count(),
                    'average_task_completion_time': self.calculate_avg_completion_time(project),
                    'team_productivity_score': self.calculate_team_productivity(project),
                    'risk_score': self.calculate_risk_score(project, completion_percentage),
                    'is_at_risk': self.calculate_risk_score(project, completion_percentage) > 50,
                }
            )
            
            if created:
                created_count += 1
        
        self.stdout.write(f'Created {created_count} ProjectAnalytics records')

    def populate_analytics_snapshots(self):
        """Create AnalyticsSnapshots for users"""
        self.stdout.write('Populating AnalyticsSnapshots...')
        
        users = User.objects.all()
        created_count = 0
        today = timezone.now().date()
        
        for user in users:
            # Get user's tasks
            if user.is_scrum_master():
                user_tasks = Task.objects.filter(project__scrum_master=user)
                user_projects = Project.objects.filter(scrum_master=user)
            else:
                user_tasks = Task.objects.filter(assigned_to=user)
                user_projects = Project.objects.filter(team_members=user)
            
            snapshot, created = AnalyticsSnapshot.objects.get_or_create(
                user=user,
                date=today,
                defaults={
                    'total_tasks': user_tasks.count(),
                    'completed_tasks': user_tasks.filter(status='done').count(),
                    'in_progress_tasks': user_tasks.filter(status='in_progress').count(),
                    'todo_tasks': user_tasks.filter(status='todo').count(),
                    'review_tasks': user_tasks.filter(status='review').count(),
                    'overdue_tasks': user_tasks.filter(
                        due_date__lt=timezone.now(),
                        status__in=['todo', 'in_progress', 'review']
                    ).count(),
                    'total_projects': user_projects.count(),
                    'active_projects': user_projects.filter(status='active').count(),
                    'completed_projects': user_projects.filter(status='completed').count(),
                    'task_completion_rate': self.calculate_completion_rate(user_tasks),
                    'average_task_duration': self.calculate_avg_task_duration(user_tasks),
                    'productivity_score': self.calculate_productivity_score(user, user_tasks, user_projects),
                    'team_size': user_projects.count() if user.is_scrum_master() else 1,
                    'team_productivity': 0,
                }
            )
            
            if created:
                created_count += 1
        
        self.stdout.write(f'Created {created_count} AnalyticsSnapshot records')

    def populate_user_productivity(self):
        """Create UserProductivity records"""
        self.stdout.write('Populating UserProductivity...')
        
        users = User.objects.all()
        created_count = 0
        today = timezone.now().date()
        
        for user in users:
            productivity, created = UserProductivity.objects.get_or_create(
                user=user,
                date=today,
                defaults={
                    'tasks_completed': Task.objects.filter(assigned_to=user, status='done').count(),
                    'tasks_created': Task.objects.filter(created_by=user).count(),
                    'tasks_updated': Task.objects.filter(assigned_to=user).count(),
                    'total_work_hours': 8.0,  # Default 8 hours
                    'productive_hours': 6.0,  # Default 6 productive hours
                    'break_time': 2.0,  # Default 2 hours break
                    'productivity_score': 75.0,  # Default score
                    'efficiency_score': 80.0,  # Default score
                    'quality_score': 85.0,  # Default score
                    'peak_productivity_hour': 10,  # Default 10 AM
                    'most_productive_day': 'Tuesday',  # Default
                    'focus_time_percentage': 75.0,  # Default 75%
                }
            )
            
            if created:
                created_count += 1
        
        self.stdout.write(f'Created {created_count} UserProductivity records')

    def calculate_completion_efficiency(self, task):
        """Calculate completion efficiency for a task"""
        if task.status == 'done' and task.estimated_hours and task.actual_hours:
            return min(100, (task.estimated_hours / task.actual_hours) * 100)
        return 0

    def calculate_priority_accuracy(self, task):
        """Calculate priority accuracy for a task"""
        # Simple calculation based on completion time vs priority
        if task.status == 'done' and task.due_date and task.completed_at:
            days_taken = (task.completed_at.date() - task.created_at.date()).days
            if task.priority == 'urgent' and days_taken <= 1:
                return 100
            elif task.priority == 'high' and days_taken <= 3:
                return 100
            elif task.priority == 'medium' and days_taken <= 7:
                return 100
            elif task.priority == 'low' and days_taken <= 14:
                return 100
        return 75  # Default score

    def calculate_planned_duration(self, project):
        """Calculate planned duration for a project"""
        if project.start_date and project.end_date:
            return (project.end_date - project.start_date).days
        return None

    def calculate_actual_duration(self, project):
        """Calculate actual duration for a project"""
        if project.status == 'completed' and project.start_date:
            return (timezone.now().date() - project.start_date).days
        return None

    def calculate_avg_completion_time(self, project):
        """Calculate average task completion time for a project"""
        completed_tasks = project.tasks.filter(status='done')
        if completed_tasks.exists():
            total_time = 0
            count = 0
            for task in completed_tasks:
                if task.created_at and task.completed_at:
                    time_diff = task.completed_at - task.created_at
                    total_time += time_diff.total_seconds() / 3600  # Convert to hours
                    count += 1
            return total_time / count if count > 0 else 0
        return 0

    def calculate_team_productivity(self, project):
        """Calculate team productivity for a project"""
        team_members = project.team_members.all()
        if team_members.exists():
            total_score = 0
            for member in team_members:
                member_tasks = project.tasks.filter(assigned_to=member)
                completed = member_tasks.filter(status='done').count()
                total = member_tasks.count()
                if total > 0:
                    total_score += (completed / total) * 100
            return total_score / team_members.count()
        return 0

    def calculate_risk_score(self, project, completion_percentage):
        """Calculate risk score for a project"""
        risk_score = 0
        
        # Time risk
        if project.end_date:
            days_remaining = (project.end_date - timezone.now().date()).days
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
        
        return min(risk_score, 100)

    def calculate_completion_rate(self, tasks):
        """Calculate completion rate for tasks"""
        if tasks.exists():
            completed = tasks.filter(status='done').count()
            return (completed / tasks.count()) * 100
        return 0

    def calculate_avg_task_duration(self, tasks):
        """Calculate average task duration"""
        completed_tasks = tasks.filter(status='done')
        if completed_tasks.exists():
            total_time = 0
            count = 0
            for task in completed_tasks:
                if task.created_at and task.completed_at:
                    time_diff = task.completed_at - task.created_at
                    total_time += time_diff.total_seconds() / 3600  # Convert to hours
                    count += 1
            return total_time / count if count > 0 else 0
        return 0

    def calculate_productivity_score(self, user, tasks, projects):
        """Calculate productivity score for a user"""
        if not tasks.exists():
            return 0
        
        # Task completion rate
        completion_rate = (tasks.filter(status='done').count() / tasks.count()) * 100
        
        # On-time completion rate
        completed_tasks = tasks.filter(status='done')
        on_time_count = 0
        for task in completed_tasks:
            if task.due_date and task.completed_at:
                if task.completed_at.date() <= task.due_date.date():
                    on_time_count += 1
        
        on_time_rate = (on_time_count / completed_tasks.count() * 100) if completed_tasks.exists() else 0
        
        # Project progress (for scrum masters)
        project_score = 0
        if user.is_scrum_master() and projects.exists():
            total_progress = 0
            for project in projects:
                project_tasks = project.tasks.all()
                if project_tasks.exists():
                    project_completion = (project_tasks.filter(status='done').count() / project_tasks.count()) * 100
                    total_progress += project_completion
            project_score = total_progress / projects.count()
        
        # Weighted average
        productivity_score = (completion_rate * 0.4) + (on_time_rate * 0.4) + (project_score * 0.2)
        return min(productivity_score, 100)

