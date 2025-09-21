# TaskFlow - Behavior-Driven Task Management Platform

A comprehensive task management platform that provides behavioral insights and productivity analytics to help teams optimize their workflow.

## Features

### Core Functionality
- **User Management & Roles**: Scrum Master and Employee roles with different permissions
- **Task Management**: Create, edit, and manage tasks with status tracking
- **Project Organization**: Organize tasks into projects with team collaboration
- **Behavioral Data Capture**: Track user interactions and work patterns
- **Analytics Dashboard**: Comprehensive insights and productivity metrics
- **Real-time Notifications**: Stay updated with task and project changes

### Key Features
- **Kanban Board View**: Visual task management with drag-and-drop functionality
- **Time Tracking**: Track time spent on tasks for accurate project estimation
- **Collaboration Tools**: Comments, attachments, and activity logs
- **Smart Analytics**: AI-powered insights and recommendations
- **Daily Summaries**: Automated daily productivity reports
- **Focus Reminders**: Intelligent notifications to maintain productivity

## Technology Stack

### Backend
- **Django 4.2.7**: Web framework
- **Django REST Framework**: API development
- **PostgreSQL**: Primary database (SQLite for development)
- **Celery**: Background task processing
- **Redis**: Caching and message broker
- **JWT Authentication**: Secure API authentication

### Frontend
- **React 18**: User interface library
- **Material-UI**: Component library
- **React Router**: Client-side routing
- **React Query**: Data fetching and caching
- **Recharts**: Data visualization
- **React Beautiful DnD**: Drag and drop functionality

## Installation

### Prerequisites
- Python 3.10+
- Node.js 16+
- PostgreSQL (for production)
- Redis (for background tasks)

### Backend Setup

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd task-management-platform
   ```

2. **Create virtual environment**
   ```bash
   python -m venv venv
   source venv/bin/activate  # On Windows: venv\Scripts\activate
   ```

3. **Install dependencies**
   ```bash
   pip install -r requirements.txt
   ```

4. **Configure environment variables**
   ```bash
   cp config.py .env
   # Edit .env with your configuration
   ```

5. **Run migrations**
   ```bash
   python manage.py migrate
   ```

6. **Create superuser**
   ```bash
   python manage.py createsuperuser
   ```

7. **Start development server**
   ```bash
   python manage.py runserver
   ```

### Frontend Setup

1. **Navigate to frontend directory**
   ```bash
   cd frontend
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Start development server**
   ```bash
   npm start
   ```

## API Endpoints

### Authentication
- `POST /api/auth/register/` - User registration
- `POST /api/auth/login/` - User login
- `POST /api/auth/token/refresh/` - Refresh JWT token
- `GET /api/auth/profile/` - Get user profile
- `PATCH /api/auth/profile/` - Update user profile

### Tasks
- `GET /api/tasks/` - List tasks
- `POST /api/tasks/` - Create task
- `GET /api/tasks/{id}/` - Get task details
- `PATCH /api/tasks/{id}/` - Update task
- `DELETE /api/tasks/{id}/` - Delete task
- `GET /api/tasks/{id}/comments/` - Get task comments
- `POST /api/tasks/{id}/comments/` - Add comment
- `GET /api/tasks/time-entries/` - Get time entries
- `POST /api/tasks/time-entries/` - Create time entry

### Projects
- `GET /api/auth/projects/` - List projects
- `POST /api/auth/projects/` - Create project
- `GET /api/auth/projects/{id}/` - Get project details
- `PATCH /api/auth/projects/{id}/` - Update project
- `DELETE /api/auth/projects/{id}/` - Delete project

### Analytics
- `GET /api/analytics/overview/` - Get analytics overview
- `GET /api/analytics/dashboard/` - Get dashboard metrics
- `GET /api/analytics/behavior/` - Get user behavior patterns
- `GET /api/analytics/projects/{id}/health/` - Get project health
- `GET /api/analytics/summaries/` - Get daily summaries
- `POST /api/analytics/summaries/generate/` - Generate daily summary

## User Roles and Permissions

### Scrum Master
- Create and configure projects
- Add or remove team members
- Oversee workflow and task status
- Assign tasks to employees
- Monitor overall progress via dashboards
- Access all project analytics

### Employee
- Access only assigned projects
- Create new task cards
- Update status and details of assigned tasks
- Add comments and attachments to tasks
- Log work time on tasks
- View personal analytics

## Database Schema

### Core Models
- **User**: Custom user model with role-based permissions
- **Project**: Project management with team members
- **Task**: Task management with status, priority, and complexity
- **TaskCategory**: Task categorization
- **TimeEntry**: Time tracking for tasks
- **UserActivity**: Behavioral data tracking
- **DashboardMetrics**: Cached analytics data
- **Notification**: System notifications

## Development

### Running Tests
```bash
# Backend tests
python manage.py test

# Frontend tests
cd frontend
npm test
```

### Code Quality
```bash
# Backend linting
flake8 .

# Frontend linting
cd frontend
npm run lint
```

## Deployment

### Production Setup
1. Configure production database (PostgreSQL)
2. Set up Redis for Celery
3. Configure email settings for notifications
4. Set up static file serving
5. Configure environment variables
6. Run migrations and collect static files

### Docker Deployment
```bash
docker-compose up -d
```

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests
5. Submit a pull request

## License

This project is licensed under the MIT License - see the LICENSE file for details.

## Support

For support and questions, please contact the development team or create an issue in the repository.
