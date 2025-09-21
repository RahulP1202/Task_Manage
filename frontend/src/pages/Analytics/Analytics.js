import React, { useState, useEffect } from 'react';
import {
  Box, Typography, Grid, Card, CardContent, Paper, Tabs, Tab,
  Button, IconButton, Chip, Avatar, LinearProgress, Alert,
  Dialog, DialogTitle, DialogContent, DialogActions, TextField,
  FormControl, InputLabel, Select, MenuItem, Tooltip, Divider
} from '@mui/material';
import {
  TrendingUp, TrendingDown, Assessment, People, Assignment,
  Schedule, CheckCircle, Warning, Error, Info,
  Refresh, Download, FilterList, Insights, Analytics as AnalyticsIcon,
  Timeline, BarChart, PieChart, ShowChart, TrendingFlat
} from '@mui/icons-material';
import {
  LineChart, Line, AreaChart, Area, BarChart as RechartsBarChart, Bar,
  PieChart as RechartsPieChart, Pie, Cell, XAxis, YAxis, CartesianGrid,
  Tooltip as RechartsTooltip, Legend, ResponsiveContainer, ComposedChart,
  RadialBarChart, RadialBar, ScatterChart, Scatter, ReferenceLine
} from 'recharts';
import { useQuery, useQueryClient } from 'react-query';
import { analyticsAPI } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { useSnackbar } from 'notistack';
import TaskTrends from './TaskTrends';
import { format, subDays, startOfWeek, endOfWeek, startOfMonth, endOfMonth } from 'date-fns';

const Analytics = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { enqueueSnackbar } = useSnackbar();
  
  const [activeTab, setActiveTab] = useState(0);
  const [dateRange, setDateRange] = useState('30');
  const [filterDialogOpen, setFilterDialogOpen] = useState(false);
  const [selectedProject, setSelectedProject] = useState('');
  const [selectedTeamMember, setSelectedTeamMember] = useState('');
  const [customDateRange, setCustomDateRange] = useState({
    start: subDays(new Date(), 30),
    end: new Date()
  });

  // Fetch analytics data
  const { data: dashboardData, isLoading: dashboardLoading, error: dashboardError } = useQuery(
    'analytics-dashboard',
    analyticsAPI.getDashboard,
    {
      enabled: !!user,
      refetchInterval: 300000, // Refetch every 5 minutes
      onError: (error) => {
        console.error('Analytics Dashboard Error:', error);
        enqueueSnackbar('Failed to load analytics data', { variant: 'error' });
      }
    }
  );

  const { data: taskTrends, isLoading: trendsLoading } = useQuery(
    ['analytics-task-trends', dateRange],
    () => analyticsAPI.getTaskTrends({ days: dateRange }),
    {
      enabled: !!user,
      onError: (error) => {
        console.error('Task Trends Error:', error);
      },
      select: (data) => {
        // Handle paginated response structure
        return data?.value || data || [];
      }
    }
  );

  const { data: projectProgress, isLoading: projectLoading } = useQuery(
    'analytics-project-progress',
    analyticsAPI.getProjectProgress,
    {
      enabled: !!user && user.is_scrum_master,
      onError: (error) => {
        console.error('Project Progress Error:', error);
      },
      select: (data) => {
        // Handle paginated response structure
        return data?.value || data || [];
      }
    }
  );

  const { data: teamPerformance, isLoading: teamLoading } = useQuery(
    'analytics-team-performance',
    analyticsAPI.getTeamPerformance,
    {
      enabled: !!user && user.is_scrum_master,
      onError: (error) => {
        console.error('Team Performance Error:', error);
      },
      select: (data) => {
        // Handle paginated response structure
        return data?.value || data || [];
      }
    }
  );

  const { data: productivityInsights, isLoading: insightsLoading } = useQuery(
    ['analytics-productivity-insights', dateRange],
    () => analyticsAPI.getProductivityInsights({ days: dateRange }),
    {
      enabled: !!user,
      onError: (error) => {
        console.error('Productivity Insights Error:', error);
      },
      select: (data) => {
        // Handle paginated response structure
        return data?.value || data || {};
      }
    }
  );

  const { data: alerts, isLoading: alertsLoading } = useQuery(
    'analytics-alerts',
    analyticsAPI.getAlerts,
    {
      enabled: !!user,
      onError: (error) => {
        console.error('Analytics Alerts Error:', error);
      },
      select: (data) => {
        // Handle paginated response structure
        return data?.value || data || [];
      }
    }
  );

  const handleTabChange = (event, newValue) => {
    setActiveTab(newValue);
  };

  const handleRefresh = () => {
    queryClient.invalidateQueries('analytics-dashboard');
    queryClient.invalidateQueries('analytics-task-trends');
    queryClient.invalidateQueries('analytics-project-progress');
    queryClient.invalidateQueries('analytics-team-performance');
    queryClient.invalidateQueries('analytics-productivity-insights');
    queryClient.invalidateQueries('analytics-alerts');
    enqueueSnackbar('Analytics data refreshed', { variant: 'success' });
  };

  const handleExportData = () => {
    // TODO: Implement data export functionality
    enqueueSnackbar('Data export feature coming soon!', { variant: 'info' });
  };

  const getSeverityColor = (severity) => {
    switch (severity) {
      case 'critical': return 'error';
      case 'high': return 'warning';
      case 'medium': return 'info';
      case 'low': return 'success';
      default: return 'default';
    }
  };

  const getTrendIcon = (trend) => {
    if (trend > 0) return <TrendingUp color="success" />;
    if (trend < 0) return <TrendingDown color="error" />;
    return <TrendingFlat color="disabled" />;
  };

  const getProductivityColor = (score) => {
    if (score >= 80) return '#4caf50'; // Green
    if (score >= 60) return '#8bc34a'; // Light Green
    if (score >= 40) return '#ff9800'; // Orange
    if (score >= 20) return '#ff5722'; // Deep Orange
    return '#f44336'; // Red
  };

  // KPI Cards Component
  const KPICard = ({ title, value, trend, icon, color, subtitle }) => (
    <Card sx={{ height: '100%', position: 'relative', overflow: 'visible' }}>
      <CardContent>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
          <Box sx={{ display: 'flex', alignItems: 'center' }}>
            <Avatar sx={{ bgcolor: `${color}.light`, color: `${color}.contrastText`, mr: 2 }}>
              {icon}
            </Avatar>
            <Box>
              <Typography variant="h6" component="div" fontWeight="bold">
                {value}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {title}
              </Typography>
            </Box>
          </Box>
          {trend !== undefined && (
            <Box sx={{ display: 'flex', alignItems: 'center' }}>
              {getTrendIcon(trend)}
              <Typography variant="caption" sx={{ ml: 1 }}>
                {trend > 0 ? '+' : ''}{trend}%
              </Typography>
            </Box>
          )}
        </Box>
        {subtitle && (
          <Typography variant="caption" color="text.secondary">
            {subtitle}
          </Typography>
        )}
      </CardContent>
    </Card>
  );

  // Loading state
  if (dashboardLoading) {
    return (
      <Box sx={{ p: 3 }}>
        <Typography variant="h4" gutterBottom>Analytics Dashboard</Typography>
        <LinearProgress sx={{ mb: 3 }} />
        <Grid container spacing={3}>
          {[1, 2, 3, 4].map((i) => (
            <Grid item xs={12} sm={6} md={3} key={i}>
              <Card sx={{ height: 120 }}>
                <CardContent>
                  <LinearProgress />
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>
      </Box>
    );
  }

  // Error state
  if (dashboardError) {
    return (
      <Box sx={{ p: 3 }}>
        <Alert severity="error" sx={{ mb: 3 }}>
          Failed to load analytics data: {dashboardError.message}
        </Alert>
        <Button variant="contained" onClick={handleRefresh} startIcon={<Refresh />}>
          Retry
        </Button>
      </Box>
    );
  }

  // Extract analytics data from the data property of the Axios response
  const analytics = {
    total_tasks: dashboardData?.data?.total_tasks || 0,
    completed_tasks: dashboardData?.data?.completed_tasks || 0,
    in_progress_tasks: dashboardData?.data?.in_progress_tasks || 0,
    todo_tasks: dashboardData?.data?.todo_tasks || 0,
    review_tasks: dashboardData?.data?.review_tasks || 0,
    overdue_tasks: dashboardData?.data?.overdue_tasks || 0,
    total_projects: dashboardData?.data?.total_projects || 0,
    active_projects: dashboardData?.data?.active_projects || 0,
    completed_projects: dashboardData?.data?.completed_projects || 0,
    task_completion_rate: dashboardData?.data?.task_completion_rate || 0,
    average_task_duration: dashboardData?.data?.average_task_duration || 0,
    productivity_score: dashboardData?.data?.productivity_score || 0,
    team_size: dashboardData?.data?.team_size || 0,
    team_productivity: dashboardData?.data?.team_productivity || 0,
  };
  const recentTasks = dashboardData?.data?.recent_tasks || [];
  const recentProjects = dashboardData?.data?.recent_projects || [];
  const recentAlerts = dashboardData?.data?.recent_alerts || [];


  return (
    <Box sx={{ p: 3 }}>
      {/* Header */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 4 }}>
        <Box>
          <Typography variant="h4" gutterBottom fontWeight="bold">
            Analytics Dashboard
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Comprehensive insights into your productivity and performance
          </Typography>
        </Box>
        <Box sx={{ display: 'flex', gap: 2 }}>
          <Button
            variant="outlined"
            startIcon={<FilterList />}
            onClick={() => setFilterDialogOpen(true)}
          >
            Filters
          </Button>
          <Button
            variant="outlined"
            startIcon={<Download />}
            onClick={handleExportData}
          >
            Export
          </Button>
          <Button
            variant="contained"
            startIcon={<Refresh />}
            onClick={handleRefresh}
          >
            Refresh
          </Button>
        </Box>
      </Box>


      {/* KPI Cards */}
      <Grid container spacing={3} sx={{ mb: 4 }}>
        <Grid item xs={12} sm={6} md={3}>
          <KPICard
            title="Total Tasks"
            value={analytics.total_tasks || 0}
            trend={5.2}
            icon={<Assignment />}
            color="primary"
            subtitle="All assigned tasks"
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <KPICard
            title="Completion Rate"
            value={`${analytics.task_completion_rate || 0}%`}
            trend={2.1}
            icon={<CheckCircle />}
            color="success"
            subtitle="Tasks completed successfully"
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <KPICard
            title="Productivity Score"
            value={analytics.productivity_score || 0}
            trend={-1.3}
            icon={<TrendingUp />}
            color="info"
            subtitle="Overall performance metric"
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <KPICard
            title="Active Projects"
            value={analytics.active_projects || 0}
            trend={0}
            icon={<Assessment />}
            color="warning"
            subtitle="Currently in progress"
          />
        </Grid>
      </Grid>

      {/* Overview Charts */}
      <Grid container spacing={3} sx={{ mb: 4 }}>
        <Grid item xs={12} lg={8}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Task Completion Trends (Last 30 Days)
              </Typography>
              <ResponsiveContainer width="100%" height={300}>
                <AreaChart data={[
                  { date: 'Week 1', completed: 12, inProgress: 8, todo: 15 },
                  { date: 'Week 2', completed: 18, inProgress: 12, todo: 10 },
                  { date: 'Week 3', completed: 22, inProgress: 6, todo: 8 },
                  { date: 'Week 4', completed: 28, inProgress: 4, todo: 5 },
                ]}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="date" />
                  <YAxis />
                  <RechartsTooltip />
                  <Area
                    type="monotone"
                    dataKey="completed"
                    stackId="1"
                    stroke="#4caf50"
                    fill="#4caf50"
                    name="Completed"
                  />
                  <Area
                    type="monotone"
                    dataKey="inProgress"
                    stackId="1"
                    stroke="#2196f3"
                    fill="#2196f3"
                    name="In Progress"
                  />
                  <Area
                    type="monotone"
                    dataKey="todo"
                    stackId="1"
                    stroke="#ff9800"
                    fill="#ff9800"
                    name="To Do"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} lg={4}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Performance Metrics
              </Typography>
              <ResponsiveContainer width="100%" height={300}>
                <RechartsBarChart data={[
                  { metric: 'Completion', value: analytics.task_completion_rate || 0 },
                  { metric: 'Productivity', value: analytics.productivity_score || 0 },
                  { metric: 'Efficiency', value: 85 },
                  { metric: 'Quality', value: 92 },
                ]}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="metric" />
                  <YAxis />
                  <RechartsTooltip />
                  <Bar dataKey="value" fill="#2196f3" />
                </RechartsBarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Alerts Section */}
      {Array.isArray(recentAlerts) && recentAlerts.length > 0 && (
        <Box sx={{ mb: 4 }}>
          <Typography variant="h6" gutterBottom>
            Recent Alerts
          </Typography>
          <Grid container spacing={2}>
            {Array.isArray(recentAlerts) ? recentAlerts.slice(0, 3).map((alert) => (
              <Grid item xs={12} md={4} key={alert.id}>
                <Alert
                  severity={getSeverityColor(alert.severity)}
                  action={
                    <IconButton
                      size="small"
                      onClick={() => analyticsAPI.markAlertRead(alert.id)}
                    >
                      ×
                    </IconButton>
                  }
                >
                  <Typography variant="subtitle2">{alert.title}</Typography>
                  <Typography variant="caption" display="block">
                    {alert.alert_type.replace('_', ' ').toUpperCase()}
                  </Typography>
                </Alert>
              </Grid>
            )) : (
              <Grid item xs={12}>
                <Typography variant="body2" color="text.secondary">
                  No alerts available
                </Typography>
              </Grid>
            )}
          </Grid>
        </Box>
      )}

      {/* Main Content Tabs */}
      <Paper sx={{ mb: 3 }}>
        <Tabs
          value={activeTab}
          onChange={handleTabChange}
          variant="scrollable"
          scrollButtons="auto"
        >
          <Tab label="Overview" icon={<Assessment />} />
          <Tab label="Task Trends" icon={<Timeline />} />
          <Tab label="Project Progress" icon={<BarChart />} />
          {user?.is_scrum_master && <Tab label="Team Performance" icon={<People />} />}
          <Tab label="Productivity Insights" icon={<Insights />} />
        </Tabs>
      </Paper>

      {/* Tab Content */}
      {activeTab === 0 && (
        <Grid container spacing={3}>
          {/* Task Status Distribution */}
          <Grid item xs={12} md={6}>
            <Card>
              <CardContent>
                <Typography variant="h6" gutterBottom>
                  Task Status Distribution
                </Typography>
                <ResponsiveContainer width="100%" height={300}>
                  <RechartsPieChart>
                    <Pie
                      data={[
                        { name: 'Completed', value: analytics.completed_tasks || 0, color: '#4caf50' },
                        { name: 'In Progress', value: analytics.in_progress_tasks || 0, color: '#2196f3' },
                        { name: 'To Do', value: analytics.todo_tasks || 0, color: '#ff9800' },
                        { name: 'Review', value: analytics.review_tasks || 0, color: '#9c27b0' },
                        { name: 'Overdue', value: analytics.overdue_tasks || 0, color: '#f44336' },
                      ]}
                      cx="50%"
                      cy="50%"
                      outerRadius={100}
                      dataKey="value"
                      label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                    >
                      {[
                        { name: 'Completed', value: analytics.completed_tasks || 0, color: '#4caf50' },
                        { name: 'In Progress', value: analytics.in_progress_tasks || 0, color: '#2196f3' },
                        { name: 'To Do', value: analytics.todo_tasks || 0, color: '#ff9800' },
                        { name: 'Review', value: analytics.review_tasks || 0, color: '#9c27b0' },
                        { name: 'Overdue', value: analytics.overdue_tasks || 0, color: '#f44336' },
                      ].map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <RechartsTooltip />
                    <Legend />
                  </RechartsPieChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </Grid>

          {/* Recent Activity */}
          <Grid item xs={12} md={6}>
            <Card>
              <CardContent>
                <Typography variant="h6" gutterBottom>
                  Recent Activity
                </Typography>
                <Box sx={{ maxHeight: 300, overflow: 'auto' }}>
                  {Array.isArray(recentTasks) ? recentTasks.map((task) => (
                    <Box key={task.id} sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                      <Avatar sx={{ bgcolor: 'primary.light', mr: 2, width: 32, height: 32 }}>
                        <Assignment fontSize="small" />
                      </Avatar>
                      <Box sx={{ flex: 1 }}>
                        <Typography variant="body2" fontWeight="medium">
                          {task.title}
                        </Typography>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <Chip
                            label={task.status}
                            size="small"
                            color={task.status === 'done' ? 'success' : 'default'}
                          />
                          <Typography variant="caption" color="text.secondary">
                            {format(new Date(task.updated_at), 'MMM dd, HH:mm')}
                          </Typography>
                        </Box>
                      </Box>
                    </Box>
                  )) : (
                    <Typography variant="body2" color="text.secondary">
                      No recent activity
                    </Typography>
                  )}
                </Box>
              </CardContent>
            </Card>
          </Grid>
        </Grid>
      )}

      {activeTab === 1 && <TaskTrends />}

      {activeTab === 2 && (
        <Grid container spacing={3}>
          {/* Project Progress Chart */}
          <Grid item xs={12} lg={8}>
            <Card>
              <CardContent>
                <Typography variant="h6" gutterBottom>
                  Project Progress Overview
                </Typography>
                {projectLoading ? (
                  <LinearProgress />
                ) : (
                  <ResponsiveContainer width="100%" height={300}>
                    <RechartsBarChart data={Array.isArray(projectProgress) ? projectProgress : []}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="project_name" />
                      <YAxis />
                      <RechartsTooltip />
                      <Bar dataKey="completion_percentage" fill="#2196f3" name="Completion %" />
                      <Bar dataKey="risk_score" fill="#f44336" name="Risk Score" />
                    </RechartsBarChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>
          </Grid>

          {/* Project Status Distribution */}
          <Grid item xs={12} lg={4}>
            <Card>
              <CardContent>
                <Typography variant="h6" gutterBottom>
                  Project Status Distribution
                </Typography>
                <ResponsiveContainer width="100%" height={300}>
                  <RechartsPieChart>
                    <Pie
                      data={[
                        { name: 'Active', value: analytics.active_projects || 0, color: '#2196f3' },
                        { name: 'Completed', value: analytics.completed_projects || 0, color: '#4caf50' },
                        { name: 'Planning', value: (analytics.total_projects || 0) - (analytics.active_projects || 0) - (analytics.completed_projects || 0), color: '#ff9800' },
                      ]}
                      cx="50%"
                      cy="50%"
                      outerRadius={100}
                      dataKey="value"
                      label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                    >
                      {[
                        { name: 'Active', value: analytics.active_projects || 0, color: '#2196f3' },
                        { name: 'Completed', value: analytics.completed_projects || 0, color: '#4caf50' },
                        { name: 'Planning', value: (analytics.total_projects || 0) - (analytics.active_projects || 0) - (analytics.completed_projects || 0), color: '#ff9800' },
                      ].map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <RechartsTooltip />
                    <Legend />
                  </RechartsPieChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </Grid>

          {/* Individual Project Cards */}
          <Grid item xs={12}>
            <Card>
              <CardContent>
                <Typography variant="h6" gutterBottom>
                  Project Details
                </Typography>
                <Grid container spacing={2}>
                  {Array.isArray(projectProgress) ? projectProgress.map((project) => (
                    <Grid item xs={12} md={6} key={project.project_id}>
                      <Paper sx={{ p: 2 }}>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                          <Typography variant="subtitle1" fontWeight="bold">
                            {project.project_name}
                          </Typography>
                          <Chip
                            label={project.is_on_track ? 'On Track' : 'At Risk'}
                            color={project.is_on_track ? 'success' : 'error'}
                            size="small"
                          />
                        </Box>
                        <Box sx={{ mb: 2 }}>
                          <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                            <Typography variant="body2">Progress</Typography>
                            <Typography variant="body2">{project.completion_percentage}%</Typography>
                          </Box>
                          <LinearProgress
                            variant="determinate"
                            value={project.completion_percentage}
                            sx={{ height: 8, borderRadius: 4 }}
                          />
                        </Box>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                          <Typography variant="caption">
                            {project.tasks_completed}/{project.tasks_total} tasks
                          </Typography>
                          <Typography variant="caption">
                            {project.days_remaining ? `${project.days_remaining} days left` : 'No deadline'}
                          </Typography>
                        </Box>
                      </Paper>
                    </Grid>
                  )) : (
                    <Grid item xs={12}>
                      <Typography variant="body2" color="text.secondary">
                        No project data available
                      </Typography>
                    </Grid>
                  )}
                </Grid>
              </CardContent>
            </Card>
          </Grid>
        </Grid>
      )}

      {activeTab === 3 && user?.is_scrum_master && (
        <Grid container spacing={3}>
          {/* Team Performance Chart */}
          <Grid item xs={12} lg={8}>
            <Card>
              <CardContent>
                <Typography variant="h6" gutterBottom>
                  Team Performance Comparison
                </Typography>
                {teamLoading ? (
                  <LinearProgress />
                ) : (
                  <ResponsiveContainer width="100%" height={300}>
                    <RechartsBarChart data={Array.isArray(teamPerformance) ? teamPerformance : []}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="user_name" />
                      <YAxis />
                      <RechartsTooltip />
                      <Bar dataKey="productivity_score" fill="#4caf50" name="Productivity Score" />
                      <Bar dataKey="efficiency_score" fill="#2196f3" name="Efficiency Score" />
                      <Bar dataKey="quality_score" fill="#9c27b0" name="Quality Score" />
                    </RechartsBarChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>
          </Grid>

          {/* Team Productivity Distribution */}
          <Grid item xs={12} lg={4}>
            <Card>
              <CardContent>
                <Typography variant="h6" gutterBottom>
                  Team Productivity Distribution
                </Typography>
                {teamLoading ? (
                  <LinearProgress />
                ) : (
                  <ResponsiveContainer width="100%" height={300}>
                    <RechartsPieChart>
                      <Pie
                        data={Array.isArray(teamPerformance) ? teamPerformance.map(member => ({
                          name: member.user_name,
                          value: member.productivity_score,
                          color: getProductivityColor(member.productivity_score)
                        })) : []}
                        cx="50%"
                        cy="50%"
                        outerRadius={100}
                        dataKey="value"
                        label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                      >
                        {Array.isArray(teamPerformance) ? teamPerformance.map((member, index) => (
                          <Cell key={`cell-${index}`} fill={getProductivityColor(member.productivity_score)} />
                        )) : []}
                      </Pie>
                      <RechartsTooltip />
                      <Legend />
                    </RechartsPieChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>
          </Grid>

          {/* Individual Team Member Cards */}
          <Grid item xs={12}>
            <Card>
              <CardContent>
                <Typography variant="h6" gutterBottom>
                  Team Member Details
                </Typography>
                <Grid container spacing={2}>
                  {Array.isArray(teamPerformance) ? teamPerformance.map((member) => (
                    <Grid item xs={12} md={4} key={member.user_id}>
                      <Paper sx={{ p: 2 }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                          <Avatar sx={{ mr: 2 }}>
                            {member.user_name.charAt(0)}
                          </Avatar>
                          <Box>
                            <Typography variant="subtitle1" fontWeight="bold">
                              {member.user_name}
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                              {member.user_email}
                            </Typography>
                          </Box>
                        </Box>
                        <Box sx={{ mb: 2 }}>
                          <Typography variant="body2" gutterBottom>Productivity Score</Typography>
                          <LinearProgress
                            variant="determinate"
                            value={member.productivity_score}
                            sx={{ height: 6, borderRadius: 3 }}
                          />
                          <Typography variant="caption">{member.productivity_score}%</Typography>
                        </Box>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                          <Typography variant="caption">
                            {member.tasks_completed} completed
                          </Typography>
                          <Typography variant="caption">
                            {member.tasks_in_progress} in progress
                          </Typography>
                        </Box>
                      </Paper>
                    </Grid>
                  )) : (
                    <Grid item xs={12}>
                      <Typography variant="body2" color="text.secondary">
                        No team performance data available
                      </Typography>
                    </Grid>
                  )}
                </Grid>
              </CardContent>
            </Card>
          </Grid>
        </Grid>
      )}

      {activeTab === 4 && (
        <Grid container spacing={3}>
          {/* Productivity Trends Chart */}
          <Grid item xs={12} lg={8}>
            <Card>
              <CardContent>
                <Typography variant="h6" gutterBottom>
                  Productivity Trends Over Time
                </Typography>
                {insightsLoading ? (
                  <LinearProgress />
                ) : (
                  <ResponsiveContainer width="100%" height={300}>
                    <LineChart data={Array.isArray(productivityInsights?.productivity_trends) ? productivityInsights.productivity_trends : []}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="date" />
                      <YAxis />
                      <RechartsTooltip />
                      <Line
                        type="monotone"
                        dataKey="score"
                        stroke="#4caf50"
                        strokeWidth={2}
                        name="Productivity Score"
                      />
                      <Line
                        type="monotone"
                        dataKey="efficiency"
                        stroke="#2196f3"
                        strokeWidth={2}
                        name="Efficiency Score"
                      />
                      <Line
                        type="monotone"
                        dataKey="quality"
                        stroke="#9c27b0"
                        strokeWidth={2}
                        name="Quality Score"
                      />
                    </LineChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>
          </Grid>

          {/* Peak Hours Chart */}
          <Grid item xs={12} lg={4}>
            <Card>
              <CardContent>
                <Typography variant="h6" gutterBottom>
                  Peak Productivity Hours
                </Typography>
                {insightsLoading ? (
                  <LinearProgress />
                ) : (
                  <ResponsiveContainer width="100%" height={300}>
                    <RechartsBarChart data={Array.isArray(productivityInsights?.peak_hours) ? productivityInsights.peak_hours.slice(0, 8) : []}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="hour" />
                      <YAxis />
                      <RechartsTooltip />
                      <Bar dataKey="productivity_score" fill="#4caf50" name="Productivity Score" />
                    </RechartsBarChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>
          </Grid>

          {/* Focus Time and Break Patterns */}
          <Grid item xs={12} md={6}>
            <Card>
              <CardContent>
                <Typography variant="h6" gutterBottom>
                  Focus Time Analysis
                </Typography>
                {insightsLoading ? (
                  <LinearProgress />
                ) : (
                  <Box>
                    <Box sx={{ mb: 3 }}>
                      <Typography variant="body2" gutterBottom>
                        Focus Time: {productivityInsights?.focus_time_percentage || 0}%
                      </Typography>
                      <LinearProgress
                        variant="determinate"
                        value={productivityInsights?.focus_time_percentage || 0}
                        sx={{ mb: 2, height: 8, borderRadius: 4 }}
                      />
                    </Box>
                    
                    {productivityInsights?.break_patterns && (
                      <Box sx={{ mb: 2 }}>
                        <Typography variant="body2" gutterBottom>
                          Break Time: {productivityInsights.break_patterns.break_percentage || 0}%
                        </Typography>
                        <LinearProgress
                          variant="determinate"
                          value={productivityInsights.break_patterns.break_percentage || 0}
                          sx={{ mb: 1, height: 6, borderRadius: 3 }}
                        />
                        <Typography variant="caption" color="text.secondary">
                          Average: {productivityInsights.break_patterns.average_break_time || 0}h per day
                        </Typography>
                      </Box>
                    )}
                  </Box>
                )}
              </CardContent>
            </Card>
          </Grid>
          
          {/* Most Productive Days */}
          <Grid item xs={12} md={6}>
            <Card>
              <CardContent>
                <Typography variant="h6" gutterBottom>
                  Most Productive Days
                </Typography>
                {insightsLoading ? (
                  <LinearProgress />
                ) : (
                  <ResponsiveContainer width="100%" height={200}>
                    <RechartsBarChart data={Array.isArray(productivityInsights?.most_productive_days) ? productivityInsights.most_productive_days : []}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="day" />
                      <YAxis />
                      <RechartsTooltip />
                      <Bar dataKey="productivity_score" fill="#2196f3" name="Productivity Score" />
                    </RechartsBarChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>
          </Grid>

          {/* Recommendations */}
          <Grid item xs={12}>
            <Card>
              <CardContent>
                <Typography variant="h6" gutterBottom>
                  Personalized Recommendations
                </Typography>
                {insightsLoading ? (
                  <LinearProgress />
                ) : (
                  <Grid container spacing={2}>
                    {Array.isArray(productivityInsights?.recommendations) ? productivityInsights.recommendations.map((recommendation, index) => (
                      <Grid item xs={12} md={6} key={index}>
                        <Alert severity="info" sx={{ mb: 1 }}>
                          {recommendation}
                        </Alert>
                      </Grid>
                    )) : (
                      <Grid item xs={12}>
                        <Typography variant="body2" color="text.secondary">
                          No recommendations available
                        </Typography>
                      </Grid>
                    )}
                  </Grid>
                )}
              </CardContent>
            </Card>
          </Grid>
        </Grid>
      )}

      {/* Filter Dialog */}
      <Dialog open={filterDialogOpen} onClose={() => setFilterDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Filter Analytics Data</DialogTitle>
        <DialogContent>
          <Box sx={{ pt: 2 }}>
            <FormControl fullWidth sx={{ mb: 2 }}>
              <InputLabel>Date Range</InputLabel>
              <Select
                value={dateRange}
                onChange={(e) => setDateRange(e.target.value)}
                label="Date Range"
              >
                <MenuItem value="7">Last 7 days</MenuItem>
                <MenuItem value="30">Last 30 days</MenuItem>
                <MenuItem value="90">Last 90 days</MenuItem>
                <MenuItem value="custom">Custom Range</MenuItem>
              </Select>
            </FormControl>
            
            {user?.is_scrum_master && (
              <>
                <FormControl fullWidth sx={{ mb: 2 }}>
                  <InputLabel>Project</InputLabel>
                  <Select
                    value={selectedProject}
                    onChange={(e) => setSelectedProject(e.target.value)}
                    label="Project"
                  >
                    <MenuItem value="">All Projects</MenuItem>
                    {/* Add project options here */}
                  </Select>
                </FormControl>
                
                <FormControl fullWidth sx={{ mb: 2 }}>
                  <InputLabel>Team Member</InputLabel>
                  <Select
                    value={selectedTeamMember}
                    onChange={(e) => setSelectedTeamMember(e.target.value)}
                    label="Team Member"
                  >
                    <MenuItem value="">All Team Members</MenuItem>
                    {/* Add team member options here */}
                  </Select>
                </FormControl>
              </>
            )}
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setFilterDialogOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={() => setFilterDialogOpen(false)}>
            Apply Filters
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default Analytics;