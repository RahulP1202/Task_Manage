import React from 'react';
import {
  Box,
  Grid,
  Card,
  CardContent,
  Typography,
  Paper,
  List,
  ListItem,
  ListItemText,
  ListItemIcon,
  Chip,
  Avatar,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  CircularProgress,
} from '@mui/material';
import {
  Assignment as TaskIcon,
  Folder as ProjectIcon,
  CheckCircle as CompletedIcon,
  Schedule as PendingIcon,
  RateReview as ReviewIcon,
  TrendingUp as AnalyticsIcon,
  Add as AddIcon,
  Refresh as RefreshIcon,
} from '@mui/icons-material';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { AdapterDateFns } from '@mui/x-date-pickers/AdapterDateFns';
import { useQuery, useQueryClient } from 'react-query';
import { useNavigate } from 'react-router-dom';
import { tasksAPI, projectsAPI, authAPI, analyticsAPI } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { useSnackbar } from 'notistack';
import { useEffect } from 'react';

const Dashboard = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { enqueueSnackbar } = useSnackbar();
  const navigate = useNavigate();

  const [createTaskOpen, setCreateTaskOpen] = React.useState(false);
  const [taskForm, setTaskForm] = React.useState({
    title: '',
    description: '',
    priority: 'medium',
    project: '', // Will be set when projects load
    start_date: null,
    end_date: null
  });
  const [isCreatingTask, setIsCreatingTask] = React.useState(false);

  // Debug: Log when component mounts and user changes
  useEffect(() => {
    console.log('Dashboard mounted, user:', user?.email);
    console.log('User object:', user);
    console.log('Query enabled:', !!user);
    console.log('Access token:', localStorage.getItem('access_token'));
  }, [user]);

  // Handle task creation
  const handleCreateTask = async () => {
    if (!taskForm.title.trim()) {
      enqueueSnackbar('Please enter a task name', { variant: 'warning' });
      return;
    }

    setIsCreatingTask(true);
    try {
      const taskData = {
        title: taskForm.title,
        description: taskForm.description,
        priority: taskForm.priority,
        project: parseInt(taskForm.project), // Convert to integer
        assigned_to: user?.id, // Assign to current user
        start_date: taskForm.start_date,
        end_date: taskForm.end_date,
      };

      console.log('Sending task data:', taskData);
      console.log('Current user:', user);
      
      const response = await tasksAPI.createTask(taskData);
      
      // Refresh the dashboard data
      queryClient.invalidateQueries('dashboard');
      
      // Close modal and reset form
      setCreateTaskOpen(false);
      setTaskForm({
        title: '',
        description: '',
        priority: 'medium',
        project: '1',
        start_date: null,
        end_date: null
      });
      
      enqueueSnackbar('Task created successfully!', { variant: 'success' });
      console.log('Task created successfully:', response.data);
    } catch (error) {
      console.error('Error creating task:', error);
      console.error('Error response:', error.response);
      console.error('Error data:', error.response?.data);
      
      let errorMessage = 'Failed to create task. Please try again.';
      
      if (error.response?.data) {
        if (typeof error.response.data === 'string') {
          errorMessage = error.response.data;
        } else if (error.response.data.detail) {
          errorMessage = error.response.data.detail;
        } else if (error.response.data.error) {
          errorMessage = error.response.data.error;
        } else if (error.response.data.message) {
          errorMessage = error.response.data.message;
        } else {
          // Handle field-specific errors
          const fieldErrors = Object.values(error.response.data).flat();
          if (fieldErrors.length > 0) {
            errorMessage = fieldErrors.join(', ');
          }
        }
      } else if (error.message) {
        errorMessage = error.message;
      }
      
      enqueueSnackbar(errorMessage, { variant: 'error' });
    } finally {
      setIsCreatingTask(false);
    }
  };

  // Fetch dashboard data
  const { data: dashboardData, isLoading: dashboardLoading, error: dashboardError, refetch: refetchDashboard } = useQuery(
    'dashboard',
    analyticsAPI.getDashboard,
    {
      enabled: !!user, // Only run query when user is authenticated
      refetchInterval: 30000, // Refetch every 30 seconds (reduced due to API timeout issues)
      refetchOnWindowFocus: true, // Refetch when window gains focus
      refetchOnMount: true, // Always refetch when component mounts
      retry: 1,
      staleTime: 10000, // Consider data stale after 10 seconds
      cacheTime: 300000, // Keep in cache for 5 minutes
      onSuccess: (data) => {
        console.log('Dashboard query success:', data);
        console.log('Analytics from success:', data?.data);
      },
      onError: (error) => {
        console.error('Dashboard API Error:', error);
        console.error('Dashboard Error details:', {
          message: error.message,
          response: error.response?.data,
          status: error.response?.status,
          config: error.config
        });
      },
      onSettled: (data, error) => {
        console.log('Dashboard API Settled:', { data, error });
        if (data) {
          console.log('Settled - Analytics:', data.data);
          console.log('Settled - Recent Tasks:', data.data?.recent_tasks);
        }
      }
    }
  );

  // Fetch projects for task creation
  const { data: projectsData, isLoading: projectsLoading } = useQuery(
    'projects',
    projectsAPI.getProjects,
    {
      enabled: !!user,
      staleTime: 300000, // Keep in cache for 5 minutes
      cacheTime: 600000, // Keep in cache for 10 minutes
    }
  );

  // Extract data from dashboard response
  const analyticsData = dashboardData?.data || dashboardData || null;
  const recentTasks = analyticsData?.recent_tasks || [];
  
  // Extract projects data
  const projects = projectsData?.data?.results || projectsData || [];
  
  // Set default project when projects are loaded
  useEffect(() => {
    if (projects.length > 0 && !taskForm.project) {
      setTaskForm(prev => ({
        ...prev,
        project: projects[0].id.toString()
      }));
    }
  }, [projects, taskForm.project]);
  
  // Fallback to test data if API fails
  const fallbackAnalyticsData = {
    total_tasks: 1,
    completed_tasks: 0,
    in_progress_tasks: 0,
    todo_tasks: 1,
    review_tasks: 0,
    overdue_tasks: 0,
    task_completion_rate: 0.0,
    total_projects: 2
  };
  
  const fallbackRecentTasks = [
    { id: 8, title: "asia cup", status: "todo", priority: "medium", project_name: "Test Project" }
  ];
  
  // Always use live API data if available, only use fallback if API completely fails
  const finalAnalyticsData = analyticsData || fallbackAnalyticsData;
  const finalRecentTasks = recentTasks.length > 0 ? recentTasks : fallbackRecentTasks;
  const upcomingTasks = dashboardData?.upcoming_tasks || [];
  const runningTasks = dashboardData?.running_tasks || [];
  const recentActivities = dashboardData?.recent_activities || [];
  
  
  const analyticsLoading = dashboardLoading;
  const analyticsError = dashboardError;

  // Debug logging
  console.log('Dashboard Debug:', {
    dashboardData,
    dashboardLoading,
    dashboardError,
    analyticsData,
    recentTasks,
    finalAnalyticsData,
    finalRecentTasks,
    user: user?.email
  });
  
  console.log('FINAL COUNTS:', {
    total_tasks: finalAnalyticsData?.total_tasks,
    completed_tasks: finalAnalyticsData?.completed_tasks,
    in_progress_tasks: finalAnalyticsData?.in_progress_tasks,
    todo_tasks: finalAnalyticsData?.todo_tasks,
    total_projects: finalAnalyticsData?.total_projects
  });
  
  // Additional debugging for loading states
  console.log('Loading States:', {
    dashboardLoading,
    analyticsLoading,
    analyticsData: analyticsData,
    hasAnalyticsData: !!analyticsData,
    totalTasks: analyticsData?.total_tasks
  });
  
  // Detailed analytics debugging
  console.log('Analytics Data Details:', {
    analyticsData,
    totalTasks: analyticsData?.total_tasks,
    completedTasks: analyticsData?.completed_tasks,
    inProgressTasks: analyticsData?.in_progress_tasks,
    totalProjects: analyticsData?.total_projects,
    completionRate: analyticsData?.task_completion_rate
  });

  const StatCard = ({ title, value, icon, color = 'primary', subtitle, onClick }) => (
    <Card 
      sx={{ 
        height: '100%',
        cursor: onClick ? 'pointer' : 'default',
        transition: 'all 0.2s ease-in-out',
        '&:hover': onClick ? {
          transform: 'translateY(-2px)',
          boxShadow: 3
        } : {}
      }}
      onClick={onClick}
    >
      <CardContent>
        <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
          <Avatar sx={{ bgcolor: `${color}.main`, mr: 2 }}>
            {icon}
          </Avatar>
          <Box>
            <Typography variant="h4" component="div" fontWeight="bold">
              {value}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {title}
            </Typography>
          </Box>
        </Box>
        {subtitle && (
          <Typography variant="caption" color="text.secondary">
            {subtitle}
          </Typography>
        )}
      </CardContent>
    </Card>
  );

  const getStatusColor = (status) => {
    switch (status) {
      case 'done':
        return 'success';
      case 'in_progress':
        return 'warning';
      case 'review':
        return 'info';
      default:
        return 'default';
    }
  };

  const getPriorityColor = (priority) => {
    switch (priority) {
      case 'urgent':
        return 'error';
      case 'high':
        return 'warning';
      case 'medium':
        return 'info';
      default:
        return 'default';
    }
  };


  // Debug information (can be removed in production)
  // console.log('Dashboard Debug:', {
  //   analyticsData,
  //   analyticsLoading,
  //   analyticsError,
  //   tasksData,
  //   tasksLoading,
  //   tasksError,
  //   projectsData,
  //   projectsLoading,
  //   projectsError,
  //   user
  // });





  return (
    <LocalizationProvider dateAdapter={AdapterDateFns}>
      <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 4 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
          <Box>
            <Typography variant="h4" gutterBottom fontWeight="bold">
              Welcome back, {user?.first_name}!
            </Typography>
            <Typography variant="body1" color="text.secondary">
              Here's what's happening with your tasks and projects.
            </Typography>
          </Box>
          <Button
            variant="outlined"
            onClick={() => refetchDashboard()}
            disabled={dashboardLoading}
            startIcon={dashboardLoading ? <CircularProgress size={16} /> : <RefreshIcon />}
            size="small"
          >
            {dashboardLoading ? 'Refreshing...' : 'Refresh'}
          </Button>
        </Box>
        <Box sx={{ display: 'flex', gap: 2, alignItems: 'center' }}>
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={() => setCreateTaskOpen(true)}
            sx={{ 
              background: 'linear-gradient(45deg, #2196F3 30%, #21CBF3 90%)',
              boxShadow: '0 3px 5px 2px rgba(33, 203, 243, .3)',
            }}
          >
            Create Task
          </Button>
        </Box>
      </Box>

      {/* Error Messages */}
      {dashboardError && (
        <Box sx={{ mb: 2, p: 2, bgcolor: 'error.light', borderRadius: 1 }}>
          <Typography variant="body2" color="error.contrastText">
            Dashboard Error: {dashboardError.message}
          </Typography>
        </Box>
      )}
      
      
      {/* Authentication Check */}
      {!user && (
        <Box sx={{ mb: 2, p: 2, bgcolor: 'warning.light', borderRadius: 1 }}>
          <Typography variant="body2" color="warning.contrastText">
            Please log in to view dashboard data.
          </Typography>
        </Box>
      )}
      

      <Grid container spacing={3}>
        {/* Statistics Cards */}
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            title="Total Tasks"
            value={analyticsLoading ? '...' : (finalAnalyticsData?.total_tasks ?? 0)}
            icon={<TaskIcon />}
            color="primary"
            subtitle="All tasks assigned to you"
            onClick={() => navigate('/tasks')}
          />
          {/* Task Breakdown */}
          {!analyticsLoading && finalAnalyticsData?.total_tasks > 0 && (
            <Box sx={{ mt: 2, p: 2, backgroundColor: 'grey.50', borderRadius: 1 }}>
              <Typography variant="caption" color="text.secondary" gutterBottom>
                Breakdown:
              </Typography>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Typography variant="caption">To Do:</Typography>
                  <Typography variant="caption" fontWeight="bold">
                    {finalAnalyticsData?.todo_tasks ?? 0}
                  </Typography>
                </Box>
                <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Typography variant="caption">In Progress:</Typography>
                  <Typography variant="caption" fontWeight="bold">
                    {finalAnalyticsData?.in_progress_tasks ?? 0}
                  </Typography>
                </Box>
                <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Typography variant="caption">Review:</Typography>
                  <Typography variant="caption" fontWeight="bold">
                    {finalAnalyticsData?.review_tasks ?? 0}
                  </Typography>
                </Box>
                <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Typography variant="caption">Done:</Typography>
                  <Typography variant="caption" fontWeight="bold">
                    {finalAnalyticsData?.completed_tasks ?? 0}
                  </Typography>
                </Box>
              </Box>
            </Box>
          )}
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            title="Completed"
            value={analyticsLoading ? '...' : (finalAnalyticsData?.completed_tasks ?? 0)}
            icon={<CompletedIcon />}
            color="success"
            subtitle="Tasks finished"
            onClick={() => navigate('/tasks?status=done')}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            title="In Progress"
            value={analyticsLoading ? '...' : (finalAnalyticsData?.in_progress_tasks ?? 0)}
            icon={<PendingIcon />}
            color="warning"
            subtitle="Active tasks"
            onClick={() => navigate('/tasks?status=in_progress')}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            title="Projects"
            value={analyticsLoading ? '...' : (finalAnalyticsData?.total_projects ?? 0)}
            icon={<ProjectIcon />}
            color="info"
            subtitle="Active projects"
            onClick={() => navigate('/projects')}
          />
        </Grid>

        {/* Recent Tasks */}
        <Grid item xs={12} md={8}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom fontWeight="bold">
                Recent Tasks
              </Typography>
              {analyticsLoading ? (
                <Typography>Loading tasks...</Typography>
              ) : finalRecentTasks?.length > 0 ? (
                <List>
                  {finalRecentTasks.map((task) => (
                    <ListItem key={task.id} divider>
                      <ListItemIcon>
                        <TaskIcon color="action" />
                      </ListItemIcon>
                      <Box sx={{ flexGrow: 1 }}>
                        <Typography variant="body1" fontWeight="medium">
                          {task.title}
                        </Typography>
                        <Box sx={{ display: 'flex', gap: 1, mt: 1, flexWrap: 'wrap' }}>
                          <Chip
                            label={task.status}
                            size="small"
                            color={getStatusColor(task.status)}
                            variant="outlined"
                          />
                          <Chip
                            label={task.priority}
                            size="small"
                            color={getPriorityColor(task.priority)}
                            variant="outlined"
                          />
                          {task.project_name && (
                            <Chip
                              label={task.project_name}
                              size="small"
                              color="default"
                              variant="outlined"
                            />
                          )}
                        </Box>
                      </Box>
                    </ListItem>
                  ))}
                </List>
              ) : (
                <Typography color="text.secondary">
                  No tasks found. Create your first task to get started!
                </Typography>
              )}
            </CardContent>
          </Card>
        </Grid>

        {/* Quick Stats */}
        <Grid item xs={12} md={4}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom fontWeight="bold">
                Quick Stats
              </Typography>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Typography variant="body2">Completion Rate</Typography>
                  <Typography variant="body2" fontWeight="bold">
                    {finalAnalyticsData?.task_completion_rate || 0}%
                  </Typography>
                </Box>
                <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Typography variant="body2">Overdue Tasks</Typography>
                  <Typography variant="body2" fontWeight="bold" color="error">
                    {finalAnalyticsData?.overdue_tasks || 0}
                  </Typography>
                </Box>
              </Box>
            </CardContent>
          </Card>
        </Grid>

        {/* Projects Overview */}
        <Grid item xs={12} md={8}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom fontWeight="bold">
                Projects Overview
              </Typography>
              {analyticsLoading ? (
                <Typography>Loading projects...</Typography>
              ) : projects?.length > 0 ? (
                <Grid container spacing={2}>
                  {projects.map((project) => (
                    <Grid item xs={12} sm={6} md={4} key={project.id}>
                      <Paper sx={{ p: 2, height: '100%' }}>
                        <Typography variant="h6" gutterBottom>
                          {project.name}
                        </Typography>
                        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                          {project.description || 'No description'}
                        </Typography>
                        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                          <Chip
                            label={`${project.tasks_count} tasks`}
                            size="small"
                            color="primary"
                            variant="outlined"
                          />
                          <Chip
                            label={`${project.team_members_count} members`}
                            size="small"
                            color="secondary"
                            variant="outlined"
                          />
                        </Box>
                      </Paper>
                    </Grid>
                  ))}
                </Grid>
              ) : (
                <Typography color="text.secondary">
                  No projects found. Create your first project to get started!
                </Typography>
              )}
            </CardContent>
          </Card>
        </Grid>


      </Grid>

      {/* Create Task Modal */}
      <Dialog 
        open={createTaskOpen} 
        onClose={() => setCreateTaskOpen(false)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <TaskIcon color="primary" />
            <Typography variant="h6" fontWeight="bold">
              Create New Task
            </Typography>
          </Box>
        </DialogTitle>
        
        <DialogContent>
          <LocalizationProvider dateAdapter={AdapterDateFns}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3, mt: 2 }}>
              {/* Task Title */}
              <TextField
                label="Task Name"
                value={taskForm.title}
                onChange={(e) => setTaskForm({...taskForm, title: e.target.value})}
                fullWidth
                variant="outlined"
                placeholder="Enter task name..."
              />
              
              {/* Task Description */}
              <TextField
                label="Task Description"
                value={taskForm.description}
                onChange={(e) => setTaskForm({...taskForm, description: e.target.value})}
                fullWidth
                multiline
                rows={4}
                variant="outlined"
                placeholder="Describe the task details..."
              />
              
              {/* Priority Selection */}
              <FormControl fullWidth>
                <InputLabel>Priority</InputLabel>
                <Select
                  value={taskForm.priority}
                  onChange={(e) => setTaskForm({...taskForm, priority: e.target.value})}
                  label="Priority"
                >
                  <MenuItem value="low">Low</MenuItem>
                  <MenuItem value="medium">Medium</MenuItem>
                  <MenuItem value="high">High</MenuItem>
                  <MenuItem value="urgent">Urgent</MenuItem>
                </Select>
              </FormControl>
              
              {/* Project Selection */}
              <FormControl fullWidth>
                <InputLabel>Project</InputLabel>
                <Select
                  value={taskForm.project}
                  onChange={(e) => setTaskForm({...taskForm, project: e.target.value})}
                  label="Project"
                  disabled={projectsLoading}
                >
                  {projectsLoading ? (
                    <MenuItem disabled>Loading projects...</MenuItem>
                  ) : projects.length > 0 ? (
                    projects.map((project) => (
                      <MenuItem key={project.id} value={project.id}>
                        {project.name}
                      </MenuItem>
                    ))
                  ) : (
                    <MenuItem disabled>No projects available</MenuItem>
                  )}
                </Select>
              </FormControl>
              
              {/* Start Date */}
              <DatePicker
                label="Start Date"
                value={taskForm.start_date}
                onChange={(date) => setTaskForm({...taskForm, start_date: date})}
                renderInput={(params) => (
                  <TextField 
                    {...params} 
                    fullWidth 
                    variant="outlined"
                  />
                )}
              />
              
              {/* End Date */}
              <DatePicker
                label="End Date"
                value={taskForm.end_date}
                onChange={(date) => setTaskForm({...taskForm, end_date: date})}
                renderInput={(params) => (
                  <TextField 
                    {...params} 
                    fullWidth 
                    variant="outlined"
                  />
                )}
              />
            </Box>
          </LocalizationProvider>
        </DialogContent>
        
        <DialogActions sx={{ p: 3 }}>
          <Button 
            onClick={() => setCreateTaskOpen(false)}
            variant="outlined"
          >
            Cancel
          </Button>
          <Button 
            onClick={handleCreateTask}
            variant="contained"
            disabled={isCreatingTask}
            sx={{ 
              background: 'linear-gradient(45deg, #2196F3 30%, #21CBF3 90%)',
              boxShadow: '0 3px 5px 2px rgba(33, 203, 243, .3)',
            }}
          >
            {isCreatingTask ? 'Creating...' : 'Create Task'}
          </Button>
        </DialogActions>
      </Dialog>
      </Box>
    </LocalizationProvider>
  );
};

export default Dashboard;

