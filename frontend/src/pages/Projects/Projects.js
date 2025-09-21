import React, { useState } from 'react';
import {
  Box,
  Typography,
  Card,
  CardContent,
  Button,
  Grid,
  Chip,
  Avatar,
  AvatarGroup,
  LinearProgress,
  IconButton,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Fab,
  Tooltip,
  Paper,
  Divider,
  List,
  ListItem,
  ListItemText,
  ListItemIcon,
  ListItemSecondaryAction,
  Badge,
  Alert,
  Skeleton,
} from '@mui/material';
import {
  Add as AddIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  Visibility as ViewIcon,
  People as PeopleIcon,
  Assignment as TaskIcon,
  TrendingUp as TrendingUpIcon,
  Schedule as ScheduleIcon,
  AttachMoney as MoneyIcon,
  Business as ClientIcon,
  MoreVert as MoreIcon,
  CheckCircle as CompletedIcon,
  PlayCircle as InProgressIcon,
  RadioButtonUnchecked as TodoIcon,
  RateReview as ReviewIcon,
} from '@mui/icons-material';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { AdapterDateFns } from '@mui/x-date-pickers/AdapterDateFns';
import { useQuery, useQueryClient } from 'react-query';
import { useNavigate } from 'react-router-dom';
import { projectsAPI, authAPI } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { useSnackbar } from 'notistack';

const Projects = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { enqueueSnackbar } = useSnackbar();
  const navigate = useNavigate();

  // State for modals and forms
  const [createProjectOpen, setCreateProjectOpen] = useState(false);
  const [editProjectOpen, setEditProjectOpen] = useState(false);
  const [viewProjectOpen, setViewProjectOpen] = useState(false);
  const [selectedProject, setSelectedProject] = useState(null);
  const [projectForm, setProjectForm] = useState({
    name: '',
    description: '',
    status: 'planning',
    priority: 'medium',
    start_date: null,
    end_date: null,
    budget: '',
    client_name: '',
    team_members: [],
  });

  // Fetch projects
  const { data: projectsData, isLoading: projectsLoading, error: projectsError } = useQuery(
    'projects',
    projectsAPI.getProjects,
    {
      refetchInterval: 30000,
      retry: 1,
      onSuccess: (data) => {
        console.log('Projects API Success - Raw Response:', data);
        console.log('Projects API Success - Data:', data?.data);
        console.log('Projects API Success - Results:', data?.data?.results);
        console.log('Projects API Success - Count:', data?.data?.count);
        console.log('Projects API Success - Next:', data?.data?.next);
      },
      onError: (error) => {
        console.error('Projects API Error:', error);
        console.error('Projects API Error Details:', {
          message: error.message,
          response: error.response?.data,
          status: error.response?.status,
          config: error.config
        });
        enqueueSnackbar('Failed to load projects', { variant: 'error' });
      },
    }
  );

  // Fetch employees for team member selection
  const { data: employeesData } = useQuery(
    'employees',
    authAPI.getEmployees,
    {
      enabled: !!user && user.is_scrum_master,
    }
  );

  // Handle paginated response from API
  const projects = projectsData?.data?.results || projectsData || [];
  
  // Debug logging
  console.log('Projects Debug:', {
    projectsData,
    projects,
    projectsLoading,
    projectsError,
    user: user ? { id: user.id, email: user.email, role: user.role, is_scrum_master: user.is_scrum_master } : null
  });

  // Handle form changes
  const handleFormChange = (field, value) => {
    setProjectForm(prev => ({
      ...prev,
      [field]: value
    }));
  };

  // Handle create project
  const handleCreateProject = async () => {
    try {
      // Validate required fields
      if (!projectForm.name.trim()) {
        enqueueSnackbar('Project name is required', { variant: 'error' });
        return;
      }

      const projectData = {
        ...projectForm,
        budget: projectForm.budget ? parseFloat(projectForm.budget) : null,
        // Convert dates to ISO string format
        start_date: projectForm.start_date ? projectForm.start_date.toISOString().split('T')[0] : null,
        end_date: projectForm.end_date ? projectForm.end_date.toISOString().split('T')[0] : null,
      };
      
      console.log('Creating project with data:', projectData);
      
      await projectsAPI.createProject(projectData);
      
      // Refresh projects list
      queryClient.invalidateQueries('projects');
      queryClient.invalidateQueries('dashboard');
      
      // Close modal and reset form
      setCreateProjectOpen(false);
      setProjectForm({
        name: '',
        description: '',
        status: 'planning',
        priority: 'medium',
        start_date: null,
        end_date: null,
        budget: '',
        client_name: '',
        team_members: [],
      });
      
      enqueueSnackbar('Project created successfully!', { variant: 'success' });
    } catch (error) {
      console.error('Create project error:', error);
      
      // Show more detailed error message
      let errorMessage = 'Failed to create project';
      if (error.response?.data) {
        if (typeof error.response.data === 'string') {
          errorMessage = error.response.data;
        } else if (error.response.data.detail) {
          errorMessage = error.response.data.detail;
        } else if (error.response.data.non_field_errors) {
          errorMessage = error.response.data.non_field_errors[0];
        } else {
          // Show first field error
          const firstError = Object.values(error.response.data)[0];
          if (Array.isArray(firstError)) {
            errorMessage = firstError[0];
          } else {
            errorMessage = firstError;
          }
        }
      }
      
      enqueueSnackbar(errorMessage, { variant: 'error' });
    }
  };

  // Handle edit project
  const handleEditProject = async () => {
    try {
      const projectData = {
        ...projectForm,
        budget: projectForm.budget ? parseFloat(projectForm.budget) : null,
      };
      
      await projectsAPI.updateProject(selectedProject.id, projectData);
      
      // Refresh projects list
      queryClient.invalidateQueries('projects');
      queryClient.invalidateQueries('dashboard');
      
      // Close modal
      setEditProjectOpen(false);
      setSelectedProject(null);
      
      enqueueSnackbar('Project updated successfully!', { variant: 'success' });
    } catch (error) {
      console.error('Update project error:', error);
      enqueueSnackbar('Failed to update project', { variant: 'error' });
    }
  };

  // Handle delete project
  const handleDeleteProject = async (project) => {
    if (window.confirm(`Are you sure you want to delete "${project.name}"?`)) {
      try {
        await projectsAPI.deleteProject(project.id);
        
        // Refresh projects list
        queryClient.invalidateQueries('projects');
        queryClient.invalidateQueries('dashboard');
        
        enqueueSnackbar('Project deleted successfully!', { variant: 'success' });
      } catch (error) {
        console.error('Delete project error:', error);
        enqueueSnackbar('Failed to delete project', { variant: 'error' });
      }
    }
  };

  // Open edit modal
  const openEditModal = (project) => {
    setSelectedProject(project);
    setProjectForm({
      name: project.name,
      description: project.description,
      status: project.status,
      priority: project.priority,
      start_date: project.start_date,
      end_date: project.end_date,
      budget: project.budget || '',
      client_name: project.client_name,
      team_members: project.team_members || [],
    });
    setEditProjectOpen(true);
  };

  // Open view modal
  const openViewModal = (project) => {
    setSelectedProject(project);
    setViewProjectOpen(true);
  };

  // Get status color
  const getStatusColor = (status) => {
    const colors = {
      planning: 'default',
      active: 'success',
      on_hold: 'warning',
      completed: 'info',
      cancelled: 'error',
    };
    return colors[status] || 'default';
  };

  // Get priority color
  const getPriorityColor = (priority) => {
    const colors = {
      low: 'success',
      medium: 'warning',
      high: 'error',
      urgent: 'error',
    };
    return colors[priority] || 'default';
  };

  // Project card component
  const ProjectCard = ({ project }) => (
    <Card sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <CardContent sx={{ flexGrow: 1 }}>
        {/* Header */}
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 2 }}>
          <Box sx={{ flexGrow: 1 }}>
            <Typography variant="h6" fontWeight="bold" gutterBottom>
              {project.name}
            </Typography>
            <Box sx={{ display: 'flex', gap: 1, mb: 1 }}>
              <Chip 
                label={project.status.replace('_', ' ')} 
                size="small" 
                color={getStatusColor(project.status)}
                variant="outlined"
              />
              <Chip 
                label={project.priority} 
                size="small" 
                color={getPriorityColor(project.priority)}
                variant="outlined"
              />
            </Box>
          </Box>
          <IconButton onClick={() => openViewModal(project)}>
            <MoreIcon />
          </IconButton>
        </Box>

        {/* Description */}
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          {project.description || 'No description provided'}
        </Typography>

        {/* Progress */}
        <Box sx={{ mb: 2 }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
            <Typography variant="caption" color="text.secondary">
              Progress
            </Typography>
            <Typography variant="caption" fontWeight="bold">
              {project.completion_percentage}%
            </Typography>
          </Box>
          <LinearProgress 
            variant="determinate" 
            value={project.completion_percentage} 
            sx={{ height: 8, borderRadius: 4 }}
          />
        </Box>

        {/* Stats */}
        <Grid container spacing={1} sx={{ mb: 2 }}>
          <Grid item xs={6}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
              <TaskIcon fontSize="small" color="action" />
              <Typography variant="caption">
                {project.tasks_count} tasks
              </Typography>
            </Box>
          </Grid>
          <Grid item xs={6}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
              <PeopleIcon fontSize="small" color="action" />
              <Typography variant="caption">
                {project.team_members_count} members
              </Typography>
            </Box>
          </Grid>
        </Grid>

        {/* Team members */}
        {project.team_members_details && project.team_members_details.length > 0 && (
          <Box sx={{ mb: 2 }}>
            <Typography variant="caption" color="text.secondary" gutterBottom>
              Team Members
            </Typography>
            <AvatarGroup max={4} sx={{ justifyContent: 'flex-start' }}>
              {project.team_members_details.map((member) => (
                <Avatar key={member.id} sx={{ width: 24, height: 24, fontSize: '0.75rem' }}>
                  {member.name.charAt(0)}
                </Avatar>
              ))}
            </AvatarGroup>
          </Box>
        )}

        {/* Client and Budget */}
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          {project.client_name && (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
              <ClientIcon fontSize="small" color="action" />
              <Typography variant="caption" color="text.secondary">
                {project.client_name}
              </Typography>
            </Box>
          )}
          {project.budget && (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
              <MoneyIcon fontSize="small" color="action" />
              <Typography variant="caption" color="text.secondary">
                ${project.budget.toLocaleString()}
              </Typography>
            </Box>
          )}
        </Box>
      </CardContent>

      {/* Actions */}
      <Box sx={{ p: 2, pt: 0 }}>
        <Divider sx={{ mb: 1 }} />
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button
            size="small"
            startIcon={<ViewIcon />}
            onClick={() => openViewModal(project)}
            sx={{ flexGrow: 1 }}
          >
            View
          </Button>
          {user?.is_scrum_master && (
            <>
              <Button
                size="small"
                startIcon={<EditIcon />}
                onClick={() => openEditModal(project)}
                variant="outlined"
              >
                Edit
              </Button>
              <Button
                size="small"
                startIcon={<DeleteIcon />}
                onClick={() => handleDeleteProject(project)}
                variant="outlined"
                color="error"
              >
                Delete
              </Button>
            </>
          )}
        </Box>
      </Box>
    </Card>
  );

  // Loading skeleton
  const ProjectSkeleton = () => (
    <Card sx={{ height: '100%' }}>
      <CardContent>
        <Skeleton variant="text" height={32} />
        <Skeleton variant="text" height={20} width="60%" />
        <Skeleton variant="rectangular" height={8} sx={{ borderRadius: 1, my: 2 }} />
        <Skeleton variant="text" height={20} />
        <Skeleton variant="text" height={20} />
      </CardContent>
    </Card>
  );

  return (
    <LocalizationProvider dateAdapter={AdapterDateFns}>
      <Box>
        {/* Header */}
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
          <Box>
            <Typography variant="h4" fontWeight="bold" gutterBottom>
              Projects
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Manage and track your projects
            </Typography>
          </Box>
          {user?.is_scrum_master && (
            <Button
              variant="contained"
              startIcon={<AddIcon />}
              onClick={() => setCreateProjectOpen(true)}
            >
              Create Project
            </Button>
          )}
        </Box>

        {/* Error Message */}
        {projectsError && (
          <Alert severity="error" sx={{ mb: 3 }}>
            Failed to load projects. Please try again.
          </Alert>
        )}

        {/* Projects Grid */}
        {projectsLoading ? (
          <Grid container spacing={3}>
            {[1, 2, 3, 4].map((i) => (
              <Grid item xs={12} sm={6} md={4} key={i}>
                <ProjectSkeleton />
              </Grid>
            ))}
          </Grid>
        ) : projects.length > 0 ? (
          <Grid container spacing={3}>
            {projects.map((project) => (
              <Grid item xs={12} sm={6} md={4} key={project.id}>
                <ProjectCard project={project} />
              </Grid>
            ))}
          </Grid>
        ) : (
          <Card>
            <CardContent sx={{ textAlign: 'center', py: 8 }}>
              <TaskIcon sx={{ fontSize: 64, color: 'text.secondary', mb: 2 }} />
              <Typography variant="h6" color="text.secondary" gutterBottom>
                No Projects Found
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
                {user?.is_scrum_master 
                  ? 'Create your first project to get started with project management.'
                  : 'You are not assigned to any projects yet.'
                }
              </Typography>
              {user?.is_scrum_master && (
                <Button
                  variant="contained"
                  startIcon={<AddIcon />}
                  onClick={() => setCreateProjectOpen(true)}
                >
                  Create Project
                </Button>
              )}
            </CardContent>
          </Card>
        )}

        {/* Create Project Dialog */}
        <Dialog open={createProjectOpen} onClose={() => setCreateProjectOpen(false)} maxWidth="md" fullWidth>
          <DialogTitle>Create New Project</DialogTitle>
          <DialogContent>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
              <TextField
                label="Project Name"
                value={projectForm.name}
                onChange={(e) => handleFormChange('name', e.target.value)}
                fullWidth
                required
              />
              <TextField
                label="Description"
                value={projectForm.description}
                onChange={(e) => handleFormChange('description', e.target.value)}
                multiline
                rows={3}
                fullWidth
              />
              <Grid container spacing={2}>
                <Grid item xs={6}>
                  <FormControl fullWidth>
                    <InputLabel>Status</InputLabel>
                    <Select
                      value={projectForm.status}
                      onChange={(e) => handleFormChange('status', e.target.value)}
                      label="Status"
                    >
                      <MenuItem value="planning">Planning</MenuItem>
                      <MenuItem value="active">Active</MenuItem>
                      <MenuItem value="on_hold">On Hold</MenuItem>
                      <MenuItem value="completed">Completed</MenuItem>
                      <MenuItem value="cancelled">Cancelled</MenuItem>
                    </Select>
                  </FormControl>
                </Grid>
                <Grid item xs={6}>
                  <FormControl fullWidth>
                    <InputLabel>Priority</InputLabel>
                    <Select
                      value={projectForm.priority}
                      onChange={(e) => handleFormChange('priority', e.target.value)}
                      label="Priority"
                    >
                      <MenuItem value="low">Low</MenuItem>
                      <MenuItem value="medium">Medium</MenuItem>
                      <MenuItem value="high">High</MenuItem>
                      <MenuItem value="urgent">Urgent</MenuItem>
                    </Select>
                  </FormControl>
                </Grid>
              </Grid>
              <Grid container spacing={2}>
                <Grid item xs={6}>
                  <DatePicker
                    label="Start Date"
                    value={projectForm.start_date}
                    onChange={(date) => handleFormChange('start_date', date)}
                    renderInput={(params) => <TextField {...params} fullWidth />}
                  />
                </Grid>
                <Grid item xs={6}>
                  <DatePicker
                    label="End Date"
                    value={projectForm.end_date}
                    onChange={(date) => handleFormChange('end_date', date)}
                    renderInput={(params) => <TextField {...params} fullWidth />}
                  />
                </Grid>
              </Grid>
              <Grid container spacing={2}>
                <Grid item xs={6}>
                  <TextField
                    label="Budget"
                    type="number"
                    value={projectForm.budget}
                    onChange={(e) => handleFormChange('budget', e.target.value)}
                    fullWidth
                    InputProps={{
                      startAdornment: <Typography sx={{ mr: 1 }}>$</Typography>
                    }}
                  />
                </Grid>
                <Grid item xs={6}>
                  <TextField
                    label="Client Name"
                    value={projectForm.client_name}
                    onChange={(e) => handleFormChange('client_name', e.target.value)}
                    fullWidth
                  />
                </Grid>
              </Grid>
              {employeesData?.results && (
                <FormControl fullWidth>
                  <InputLabel>Team Members</InputLabel>
                  <Select
                    multiple
                    value={projectForm.team_members}
                    onChange={(e) => handleFormChange('team_members', e.target.value)}
                    label="Team Members"
                  >
                    {employeesData.results.map((employee) => (
                      <MenuItem key={employee.id} value={employee.id}>
                        {employee.full_name} ({employee.email})
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              )}
            </Box>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setCreateProjectOpen(false)}>Cancel</Button>
            <Button onClick={handleCreateProject} variant="contained">
              Create Project
            </Button>
          </DialogActions>
        </Dialog>

        {/* Edit Project Dialog */}
        <Dialog open={editProjectOpen} onClose={() => setEditProjectOpen(false)} maxWidth="md" fullWidth>
          <DialogTitle>Edit Project</DialogTitle>
          <DialogContent>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
              <TextField
                label="Project Name"
                value={projectForm.name}
                onChange={(e) => handleFormChange('name', e.target.value)}
                fullWidth
                required
              />
              <TextField
                label="Description"
                value={projectForm.description}
                onChange={(e) => handleFormChange('description', e.target.value)}
                multiline
                rows={3}
                fullWidth
              />
              <Grid container spacing={2}>
                <Grid item xs={6}>
                  <FormControl fullWidth>
                    <InputLabel>Status</InputLabel>
                    <Select
                      value={projectForm.status}
                      onChange={(e) => handleFormChange('status', e.target.value)}
                      label="Status"
                    >
                      <MenuItem value="planning">Planning</MenuItem>
                      <MenuItem value="active">Active</MenuItem>
                      <MenuItem value="on_hold">On Hold</MenuItem>
                      <MenuItem value="completed">Completed</MenuItem>
                      <MenuItem value="cancelled">Cancelled</MenuItem>
                    </Select>
                  </FormControl>
                </Grid>
                <Grid item xs={6}>
                  <FormControl fullWidth>
                    <InputLabel>Priority</InputLabel>
                    <Select
                      value={projectForm.priority}
                      onChange={(e) => handleFormChange('priority', e.target.value)}
                      label="Priority"
                    >
                      <MenuItem value="low">Low</MenuItem>
                      <MenuItem value="medium">Medium</MenuItem>
                      <MenuItem value="high">High</MenuItem>
                      <MenuItem value="urgent">Urgent</MenuItem>
                    </Select>
                  </FormControl>
                </Grid>
              </Grid>
              <Grid container spacing={2}>
                <Grid item xs={6}>
                  <DatePicker
                    label="Start Date"
                    value={projectForm.start_date}
                    onChange={(date) => handleFormChange('start_date', date)}
                    renderInput={(params) => <TextField {...params} fullWidth />}
                  />
                </Grid>
                <Grid item xs={6}>
                  <DatePicker
                    label="End Date"
                    value={projectForm.end_date}
                    onChange={(date) => handleFormChange('end_date', date)}
                    renderInput={(params) => <TextField {...params} fullWidth />}
                  />
                </Grid>
              </Grid>
              <Grid container spacing={2}>
                <Grid item xs={6}>
                  <TextField
                    label="Budget"
                    type="number"
                    value={projectForm.budget}
                    onChange={(e) => handleFormChange('budget', e.target.value)}
                    fullWidth
                    InputProps={{
                      startAdornment: <Typography sx={{ mr: 1 }}>$</Typography>
                    }}
                  />
                </Grid>
                <Grid item xs={6}>
                  <TextField
                    label="Client Name"
                    value={projectForm.client_name}
                    onChange={(e) => handleFormChange('client_name', e.target.value)}
                    fullWidth
                  />
                </Grid>
              </Grid>
              {employeesData?.results && (
                <FormControl fullWidth>
                  <InputLabel>Team Members</InputLabel>
                  <Select
                    multiple
                    value={projectForm.team_members}
                    onChange={(e) => handleFormChange('team_members', e.target.value)}
                    label="Team Members"
                  >
                    {employeesData.results.map((employee) => (
                      <MenuItem key={employee.id} value={employee.id}>
                        {employee.full_name} ({employee.email})
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              )}
            </Box>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setEditProjectOpen(false)}>Cancel</Button>
            <Button onClick={handleEditProject} variant="contained">
              Update Project
            </Button>
          </DialogActions>
        </Dialog>

        {/* View Project Dialog */}
        <Dialog open={viewProjectOpen} onClose={() => setViewProjectOpen(false)} maxWidth="md" fullWidth>
          <DialogTitle>
            {selectedProject?.name}
            <Box sx={{ display: 'flex', gap: 1, mt: 1 }}>
              <Chip 
                label={selectedProject?.status?.replace('_', ' ')} 
                size="small" 
                color={getStatusColor(selectedProject?.status)}
                variant="outlined"
              />
              <Chip 
                label={selectedProject?.priority} 
                size="small" 
                color={getPriorityColor(selectedProject?.priority)}
                variant="outlined"
              />
            </Box>
          </DialogTitle>
          <DialogContent>
            {selectedProject && (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                {/* Description */}
                <Box>
                  <Typography variant="h6" gutterBottom>Description</Typography>
                  <Typography variant="body2" color="text.secondary">
                    {selectedProject.description || 'No description provided'}
                  </Typography>
                </Box>

                {/* Progress */}
                <Box>
                  <Typography variant="h6" gutterBottom>Progress</Typography>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                    <Typography variant="body2" color="text.secondary">
                      Completion
                    </Typography>
                    <Typography variant="body2" fontWeight="bold">
                      {selectedProject.completion_percentage}%
                    </Typography>
                  </Box>
                  <LinearProgress 
                    variant="determinate" 
                    value={selectedProject.completion_percentage} 
                    sx={{ height: 8, borderRadius: 4, mb: 2 }}
                  />
                  
                  {/* Task breakdown */}
                  <Grid container spacing={2}>
                    <Grid item xs={3}>
                      <Box sx={{ textAlign: 'center' }}>
                        <Typography variant="h6" color="success.main">
                          {selectedProject.completed_tasks_count}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          Completed
                        </Typography>
                      </Box>
                    </Grid>
                    <Grid item xs={3}>
                      <Box sx={{ textAlign: 'center' }}>
                        <Typography variant="h6" color="warning.main">
                          {selectedProject.in_progress_tasks_count}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          In Progress
                        </Typography>
                      </Box>
                    </Grid>
                    <Grid item xs={3}>
                      <Box sx={{ textAlign: 'center' }}>
                        <Typography variant="h6" color="info.main">
                          {selectedProject.todo_tasks_count}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          To Do
                        </Typography>
                      </Box>
                    </Grid>
                    <Grid item xs={3}>
                      <Box sx={{ textAlign: 'center' }}>
                        <Typography variant="h6" color="primary.main">
                          {selectedProject.review_tasks_count}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          Review
                        </Typography>
                      </Box>
                    </Grid>
                  </Grid>
                </Box>

                {/* Project Details */}
                <Grid container spacing={2}>
                  <Grid item xs={6}>
                    <Typography variant="h6" gutterBottom>Project Details</Typography>
                    <List dense>
                      <ListItem>
                        <ListItemIcon><ScheduleIcon /></ListItemIcon>
                        <ListItemText 
                          primary="Start Date" 
                          secondary={selectedProject.start_date || 'Not set'} 
                        />
                      </ListItem>
                      <ListItem>
                        <ListItemIcon><ScheduleIcon /></ListItemIcon>
                        <ListItemText 
                          primary="End Date" 
                          secondary={selectedProject.end_date || 'Not set'} 
                        />
                      </ListItem>
                      {selectedProject.days_remaining !== null && (
                        <ListItem>
                          <ListItemIcon><ScheduleIcon /></ListItemIcon>
                          <ListItemText 
                            primary="Days Remaining" 
                            secondary={selectedProject.days_remaining} 
                          />
                        </ListItem>
                      )}
                    </List>
                  </Grid>
                  <Grid item xs={6}>
                    <Typography variant="h6" gutterBottom>Additional Info</Typography>
                    <List dense>
                      {selectedProject.client_name && (
                        <ListItem>
                          <ListItemIcon><ClientIcon /></ListItemIcon>
                          <ListItemText 
                            primary="Client" 
                            secondary={selectedProject.client_name} 
                          />
                        </ListItem>
                      )}
                      {selectedProject.budget && (
                        <ListItem>
                          <ListItemIcon><MoneyIcon /></ListItemIcon>
                          <ListItemText 
                            primary="Budget" 
                            secondary={`$${selectedProject.budget.toLocaleString()}`} 
                          />
                        </ListItem>
                      )}
                      <ListItem>
                        <ListItemIcon><PeopleIcon /></ListItemIcon>
                        <ListItemText 
                          primary="Team Members" 
                          secondary={selectedProject.team_members_count} 
                        />
                      </ListItem>
                    </List>
                  </Grid>
                </Grid>

                {/* Team Members */}
                {selectedProject.team_members_details && selectedProject.team_members_details.length > 0 && (
                  <Box>
                    <Typography variant="h6" gutterBottom>Team Members</Typography>
                    <List dense>
                      {selectedProject.team_members_details.map((member) => (
                        <ListItem key={member.id}>
                          <ListItemIcon>
                            <Avatar sx={{ width: 32, height: 32 }}>
                              {member.name.charAt(0)}
                            </Avatar>
                          </ListItemIcon>
                          <ListItemText 
                            primary={member.name} 
                            secondary={member.email} 
                          />
                        </ListItem>
                      ))}
                    </List>
                  </Box>
                )}
              </Box>
            )}
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setViewProjectOpen(false)}>Close</Button>
            {user?.is_scrum_master && (
              <Button 
                onClick={() => {
                  setViewProjectOpen(false);
                  openEditModal(selectedProject);
                }} 
                variant="contained"
              >
                Edit Project
              </Button>
            )}
          </DialogActions>
        </Dialog>
      </Box>
    </LocalizationProvider>
  );
};

export default Projects;