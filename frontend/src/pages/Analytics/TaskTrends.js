import React, { useState } from 'react';
import {
  Box,
  Card,
  CardContent,
  Typography,
  Grid,
  Button,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Chip,
  LinearProgress,
  Alert,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  List,
  ListItem,
  ListItemText,
  ListItemIcon,
  Divider,
  Paper,
  Avatar,
  Tooltip,
  IconButton
} from '@mui/material';
import {
  TrendingUp,
  TrendingDown,
  TrendingFlat,
  ExpandMore,
  CheckCircle,
  Warning,
  Error,
  Info,
  Person,
  Assignment,
  Assessment,
  Schedule,
  Star,
  Refresh,
  Download,
  FilterList
} from '@mui/icons-material';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  AreaChart,
  Area
} from 'recharts';
import { useQuery, useQueryClient } from 'react-query';
import { analyticsAPI } from '../../services/api';
import { useSnackbar } from 'notistack';

const TaskTrends = () => {
  const [dateRange, setDateRange] = useState(30);
  const [period, setPeriod] = useState('daily');
  const { enqueueSnackbar } = useSnackbar();
  const queryClient = useQueryClient();

  // Fetch task trends data
  const { data: trendsData, isLoading, error } = useQuery(
    ['task-trends', dateRange, period],
    () => analyticsAPI.getTaskTrends({ days: dateRange, period }),
    {
      onError: (error) => {
        console.error('Task Trends Error:', error);
        enqueueSnackbar('Failed to load task trends data', { variant: 'error' });
      }
    }
  );

  const handleRefresh = () => {
    queryClient.invalidateQueries(['task-trends', dateRange, period]);
    enqueueSnackbar('Task trends data refreshed', { variant: 'success' });
  };

  const handleExport = () => {
    // Export functionality
    enqueueSnackbar('Export functionality coming soon', { variant: 'info' });
  };

  if (isLoading) {
    return (
      <Box sx={{ p: 3 }}>
        <LinearProgress />
        <Typography variant="h6" sx={{ mt: 2 }}>
          Loading task trends...
        </Typography>
      </Box>
    );
  }

  if (error) {
    return (
      <Box sx={{ p: 3 }}>
        <Alert severity="error">
          Failed to load task trends data. Please try again.
        </Alert>
      </Box>
    );
  }

  if (!trendsData) {
    return (
      <Box sx={{ p: 3 }}>
        <Alert severity="info">
          No task trends data available for the selected period.
        </Alert>
      </Box>
    );
  }

  const {
    completion_trends = [],
    workflow_metrics = {},
    productivity_insights = {},
    team_performance = null,
    project_trends = [],
    bottlenecks = [],
    recommendations = [],
    summary = {}
  } = trendsData;

  // Chart data preparation
  const completionChartData = completion_trends.map(trend => ({
    date: trend.period,
    completed: trend.completed_tasks,
    inProgress: trend.in_progress_tasks,
    todo: trend.todo_tasks,
    review: trend.review_tasks,
    completionRate: trend.completion_rate,
    productivity: trend.productivity_score
  }));

  const productivityChartData = productivity_insights.daily_scores || [];

  const statusDistribution = workflow_metrics.task_flow?.status_distribution || {};
  const statusChartData = Object.entries(statusDistribution).map(([status, count]) => ({
    name: status.charAt(0).toUpperCase() + status.slice(1),
    value: count,
    color: getStatusColor(status)
  }));

  const priorityDistribution = workflow_metrics.task_flow?.priority_distribution || {};
  const priorityChartData = Object.entries(priorityDistribution).map(([priority, count]) => ({
    name: priority.charAt(0).toUpperCase() + priority.slice(1),
    value: count,
    color: getPriorityColor(priority)
  }));

  return (
    <Box sx={{ p: 3 }}>
      {/* Header */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 4 }}>
        <Box>
          <Typography variant="h4" gutterBottom fontWeight="bold">
            Task Trends & Workflow Analytics
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Comprehensive analysis of task completion patterns and workflow performance
          </Typography>
        </Box>
        <Box sx={{ display: 'flex', gap: 2 }}>
          <FormControl size="small" sx={{ minWidth: 120 }}>
            <InputLabel>Period</InputLabel>
            <Select
              value={period}
              label="Period"
              onChange={(e) => setPeriod(e.target.value)}
            >
              <MenuItem value="daily">Daily</MenuItem>
              <MenuItem value="weekly">Weekly</MenuItem>
              <MenuItem value="monthly">Monthly</MenuItem>
            </Select>
          </FormControl>
          <FormControl size="small" sx={{ minWidth: 120 }}>
            <InputLabel>Days</InputLabel>
            <Select
              value={dateRange}
              label="Days"
              onChange={(e) => setDateRange(e.target.value)}
            >
              <MenuItem value={7}>7 days</MenuItem>
              <MenuItem value={30}>30 days</MenuItem>
              <MenuItem value={90}>90 days</MenuItem>
            </Select>
          </FormControl>
          <Button
            variant="outlined"
            startIcon={<Refresh />}
            onClick={handleRefresh}
          >
            Refresh
          </Button>
          <Button
            variant="outlined"
            startIcon={<Download />}
            onClick={handleExport}
          >
            Export
          </Button>
        </Box>
      </Box>

      {/* Summary Cards */}
      <Grid container spacing={3} sx={{ mb: 4 }}>
        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                <Assignment color="primary" sx={{ mr: 1 }} />
                <Typography variant="h6">Total Tasks</Typography>
              </Box>
              <Typography variant="h4" fontWeight="bold">
                {workflow_metrics.task_flow?.total_tasks || 0}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {summary.key_metrics?.total_tasks_analyzed || 0} analyzed
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                <CheckCircle color="success" sx={{ mr: 1 }} />
                <Typography variant="h6">Completion Rate</Typography>
              </Box>
              <Typography variant="h4" fontWeight="bold">
                {workflow_metrics.task_flow?.completion_rate || 0}%
              </Typography>
              <Box sx={{ display: 'flex', alignItems: 'center', mt: 1 }}>
                {getTrendIcon(summary.trend_direction)}
                <Typography variant="body2" sx={{ ml: 1 }}>
                  {summary.trend_direction}
                </Typography>
              </Box>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                <TrendingUp color="info" sx={{ mr: 1 }} />
                <Typography variant="h6">Productivity</Typography>
              </Box>
              <Typography variant="h4" fontWeight="bold">
                {productivity_insights.average_productivity || 0}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {productivity_insights.productivity_trend} trend
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                <Assessment color="warning" sx={{ mr: 1 }} />
                <Typography variant="h6">Efficiency</Typography>
              </Box>
              <Typography variant="h4" fontWeight="bold">
                {workflow_metrics.efficiency_score || 0}%
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Workflow efficiency
              </Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Charts Section */}
      <Grid container spacing={3} sx={{ mb: 4 }}>
        {/* Task Completion Trends */}
        <Grid item xs={12} lg={8}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Task Completion Trends
              </Typography>
              <ResponsiveContainer width="100%" height={300}>
                <AreaChart data={completionChartData}>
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
                  <Area
                    type="monotone"
                    dataKey="review"
                    stackId="1"
                    stroke="#9c27b0"
                    fill="#9c27b0"
                    name="Review"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </Grid>

        {/* Status Distribution */}
        <Grid item xs={12} lg={4}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Task Status Distribution
              </Typography>
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={statusChartData}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                    outerRadius={80}
                    fill="#8884d8"
                    dataKey="value"
                  >
                    {statusChartData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <RechartsTooltip />
                </PieChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Productivity Insights */}
      <Grid container spacing={3} sx={{ mb: 4 }}>
        <Grid item xs={12} lg={6}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Daily Productivity Trends
              </Typography>
              <ResponsiveContainer width="100%" height={250}>
                <LineChart data={productivityChartData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="date" />
                  <YAxis />
                  <RechartsTooltip />
                  <Line
                    type="monotone"
                    dataKey="productivity_score"
                    stroke="#4caf50"
                    strokeWidth={2}
                    name="Productivity Score"
                  />
                </LineChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} lg={6}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Priority Distribution
              </Typography>
              <ResponsiveContainer width="100%" height={250}>
                <BarChart data={priorityChartData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" />
                  <YAxis />
                  <RechartsTooltip />
                  <Bar dataKey="value" fill="#2196f3" />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Workflow Metrics */}
      <Grid container spacing={3} sx={{ mb: 4 }}>
        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Time Metrics
              </Typography>
              <Box sx={{ mb: 2 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                  <Typography variant="body2">Avg Completion Time</Typography>
                  <Typography variant="body2" fontWeight="bold">
                    {workflow_metrics.time_metrics?.avg_completion_time_hours || 0}h
                  </Typography>
                </Box>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                  <Typography variant="body2">Avg Time in Progress</Typography>
                  <Typography variant="body2" fontWeight="bold">
                    {workflow_metrics.time_metrics?.avg_time_in_progress_hours || 0}h
                  </Typography>
                </Box>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                  <Typography variant="body2">Avg Time in Review</Typography>
                  <Typography variant="body2" fontWeight="bold">
                    {workflow_metrics.time_metrics?.avg_time_in_review_hours || 0}h
                  </Typography>
                </Box>
                <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Typography variant="body2">Overdue Tasks</Typography>
                  <Typography variant="body2" fontWeight="bold" color="error">
                    {workflow_metrics.time_metrics?.overdue_tasks || 0}
                  </Typography>
                </Box>
              </Box>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Productivity Insights
              </Typography>
              <Box sx={{ mb: 2 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                  <Typography variant="body2">Average Productivity</Typography>
                  <Typography variant="body2" fontWeight="bold">
                    {productivity_insights.average_productivity || 0}
                  </Typography>
                </Box>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                  <Typography variant="body2">Consistency Score</Typography>
                  <Typography variant="body2" fontWeight="bold">
                    {productivity_insights.consistency_score || 0}%
                  </Typography>
                </Box>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                  <Typography variant="body2">Trend</Typography>
                  <Chip
                    label={productivity_insights.productivity_trend || 'stable'}
                    color={getTrendColor(productivity_insights.productivity_trend)}
                    size="small"
                  />
                </Box>
                {productivity_insights.peak_productivity_day && (
                  <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                    <Typography variant="body2">Peak Day</Typography>
                    <Typography variant="body2" fontWeight="bold">
                      {productivity_insights.peak_productivity_day.date}
                    </Typography>
                  </Box>
                )}
              </Box>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Team Performance (for scrum masters) */}
      {team_performance && (
        <Grid container spacing={3} sx={{ mb: 4 }}>
          <Grid item xs={12}>
            <Card>
              <CardContent>
                <Typography variant="h6" gutterBottom>
                  Team Performance
                </Typography>
                <Grid container spacing={2}>
                  {team_performance.top_performers?.map((member, index) => (
                    <Grid item xs={12} sm={6} md={4} key={member.user_id}>
                      <Paper sx={{ p: 2, textAlign: 'center' }}>
                        <Avatar sx={{ mx: 'auto', mb: 1, bgcolor: 'primary.main' }}>
                          {member.user_name.charAt(0)}
                        </Avatar>
                        <Typography variant="subtitle1" fontWeight="bold">
                          {member.user_name}
                        </Typography>
                        <Typography variant="body2" color="text.secondary">
                          {member.role}
                        </Typography>
                        <Box sx={{ mt: 1 }}>
                          <Typography variant="h6" color="primary">
                            {member.productivity_score}
                          </Typography>
                          <Typography variant="caption">
                            Productivity Score
                          </Typography>
                        </Box>
                        <Box sx={{ mt: 1 }}>
                          <Typography variant="body2">
                            {member.completion_rate}% completion rate
                          </Typography>
                          <Typography variant="body2">
                            {member.total_tasks} tasks
                          </Typography>
                        </Box>
                      </Paper>
                    </Grid>
                  ))}
                </Grid>
              </CardContent>
            </Card>
          </Grid>
        </Grid>
      )}

      {/* Bottlenecks and Recommendations */}
      <Grid container spacing={3}>
        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Workflow Bottlenecks
              </Typography>
              {bottlenecks.length > 0 ? (
                <List>
                  {bottlenecks.map((bottleneck, index) => (
                    <ListItem key={index}>
                      <ListItemIcon>
                        {getBottleneckIcon(bottleneck.severity)}
                      </ListItemIcon>
                      <ListItemText
                        primary={bottleneck.description}
                        secondary={bottleneck.recommendation}
                      />
                    </ListItem>
                  ))}
                </List>
              ) : (
                <Alert severity="success">
                  No significant bottlenecks detected in your workflow.
                </Alert>
              )}
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Performance Recommendations
              </Typography>
              {recommendations.length > 0 ? (
                <List>
                  {recommendations.map((rec, index) => (
                    <ListItem key={index}>
                      <ListItemIcon>
                        {getRecommendationIcon(rec.priority)}
                      </ListItemIcon>
                      <ListItemText
                        primary={rec.title}
                        secondary={rec.action}
                      />
                    </ListItem>
                  ))}
                </List>
              ) : (
                <Alert severity="info">
                  Keep up the great work! No specific recommendations at this time.
                </Alert>
              )}
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>
  );
};

// Helper functions
const getTrendIcon = (trend) => {
  switch (trend) {
    case 'improving':
      return <TrendingUp color="success" />;
    case 'declining':
      return <TrendingDown color="error" />;
    default:
      return <TrendingFlat color="disabled" />;
  }
};

const getTrendColor = (trend) => {
  switch (trend) {
    case 'improving':
      return 'success';
    case 'declining':
      return 'error';
    default:
      return 'default';
  }
};

const getStatusColor = (status) => {
  switch (status) {
    case 'done':
      return '#4caf50';
    case 'in_progress':
      return '#2196f3';
    case 'todo':
      return '#ff9800';
    case 'review':
      return '#9c27b0';
    default:
      return '#757575';
  }
};

const getPriorityColor = (priority) => {
  switch (priority) {
    case 'urgent':
      return '#f44336';
    case 'high':
      return '#ff9800';
    case 'medium':
      return '#2196f3';
    case 'low':
      return '#4caf50';
    default:
      return '#757575';
  }
};

const getBottleneckIcon = (severity) => {
  switch (severity) {
    case 'high':
      return <Error color="error" />;
    case 'medium':
      return <Warning color="warning" />;
    default:
      return <Info color="info" />;
  }
};

const getRecommendationIcon = (priority) => {
  switch (priority) {
    case 'high':
      return <Error color="error" />;
    case 'medium':
      return <Warning color="warning" />;
    default:
      return <Info color="info" />;
  }
};

export default TaskTrends;
