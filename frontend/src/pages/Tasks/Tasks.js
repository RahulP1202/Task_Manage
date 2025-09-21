import React from 'react';
import { 
  Box, 
  Typography, 
  Card, 
  CardContent, 
  Grid, 
  List, 
  ListItem, 
  ListItemText, 
  ListItemIcon,
  Chip,
  Button,
  CircularProgress,
  Alert,
  Paper,
  Tabs,
  Tab,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Divider
} from '@mui/material';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  useDroppable,
  DragOverlay,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import {
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { 
  Assignment as TaskIcon, 
  Add as AddIcon,
  CheckCircle as CompletedIcon,
  Pending as PendingIcon,
  PlayArrow as InProgressIcon,
  RateReview as ReviewIcon
} from '@mui/icons-material';
import { useQuery, useQueryClient } from 'react-query';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { tasksAPI } from '../../services/api';
import { useSnackbar } from 'notistack';

const Tasks = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { enqueueSnackbar } = useSnackbar();
  const [searchParams] = useSearchParams();
  const [activeTab, setActiveTab] = React.useState(0);
  const [selectedTask, setSelectedTask] = React.useState(null);
  const [taskDetailsOpen, setTaskDetailsOpen] = React.useState(false);
  const [activeTask, setActiveTask] = React.useState(null);

  // DnD sensors
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 5,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );
  
  // Get filters from URL params
  const statusFilter = searchParams.get('status');
  const assignedToFilter = searchParams.get('assigned_to');

  // Fetch all tasks
  const { data: tasksData, isLoading: tasksLoading, error: tasksError } = useQuery(
    'all-tasks',
    async () => {
      // Fetch all pages to get complete task list
      let allTasks = [];
      let page = 1;
      let hasMore = true;
      
      while (hasMore) {
        const response = await tasksAPI.getTasks({ 
          page: page, 
          page_size: 100, 
          ordering: '-created_at' 
        });
        
        const tasks = response.data.results || [];
        allTasks = allTasks.concat(tasks);
        
        hasMore = tasks.length === 100; // If we got less than 100, we're done
        page++;
        
        if (page > 10) break; // Safety break
      }
      
      return {
        data: {
          count: allTasks.length,
          results: allTasks
        }
      };
    },
    {
      refetchInterval: 30000,
      retry: 1,
      onError: (error) => {
        console.error('Tasks API Error:', error);
      }
    }
  );

  // Define status columns
  const statusColumns = [
    { key: 'todo', label: 'To Do', icon: <TaskIcon />, color: 'default' },
    { key: 'in_progress', label: 'In Progress', icon: <InProgressIcon />, color: 'warning' },
    { key: 'review', label: 'Review', icon: <ReviewIcon />, color: 'info' },
    { key: 'done', label: 'Done', icon: <CompletedIcon />, color: 'success' }
  ];

  // Filter tasks by status
  const getTasksByStatus = (status) => {
    if (!tasksData?.data?.results) return [];
    let tasks = tasksData.data.results.filter(task => task.status === status);
    
    // Apply assigned_to filter if present
    if (assignedToFilter) {
      tasks = tasks.filter(task => task.assigned_to === parseInt(assignedToFilter));
    }
    
    return tasks;
  };

  const getFilteredTasks = () => {
    if (!tasksData?.data?.results) return [];
    let tasks = tasksData.data.results;
    
    // Apply status filter if present
    if (statusFilter) {
      tasks = tasks.filter(task => task.status === statusFilter);
    }
    
    // Apply assigned_to filter if present
    if (assignedToFilter) {
      tasks = tasks.filter(task => task.assigned_to === parseInt(assignedToFilter));
    }
    
    return tasks;
  };

  const getFilterTitle = () => {
    if (assignedToFilter && tasksData?.data?.results) {
      const assignedUser = tasksData.data.results.find(task => task.assigned_to === parseInt(assignedToFilter));
      const userName = assignedUser?.assigned_to_name || 'Unknown User';
      
      if (statusFilter) {
        switch (statusFilter) {
          case 'done':
            return `${userName}'s Completed Tasks`;
          case 'in_progress':
            return `${userName}'s In Progress Tasks`;
          case 'review':
            return `${userName}'s Review Tasks`;
          case 'todo':
            return `${userName}'s To Do Tasks`;
          default:
            return `${userName}'s Tasks`;
        }
      } else {
        return `${userName}'s Tasks`;
      }
    }
    
    switch (statusFilter) {
      case 'done':
        return 'Completed Tasks';
      case 'in_progress':
        return 'In Progress Tasks';
      case 'review':
        return 'Review Tasks';
      case 'todo':
        return 'To Do Tasks';
      default:
        return 'All Tasks';
    }
  };

  const handleTabChange = (event, newValue) => {
    setActiveTab(newValue);
  };

  const handleTaskClick = (task) => {
    setSelectedTask(task);
    setTaskDetailsOpen(true);
  };

  const handleCloseTaskDetails = () => {
    setTaskDetailsOpen(false);
    setSelectedTask(null);
  };

  const handleDragStart = (event) => {
    const { active } = event;
    console.log('Drag start event:', { active: active?.id });
    
    // Find the task being dragged
    const task = tasksData?.data?.results?.find(t => t.id.toString() === active.id);
    setActiveTask(task);
  };

  const handleDragEnd = async (event) => {
    const { active, over } = event;
    
    console.log('Drag end event:', { active: active?.id, over: over?.id });

    // If dropped outside a droppable area
    if (!over) {
      console.log('Dropped outside droppable area');
      return;
    }

    // Get the task that was dragged
    const task = tasksData?.data?.results?.find(t => t.id.toString() === active.id);
    if (!task) {
      console.log('Task not found for ID:', active.id);
      return;
    }

    // Get the new status from the destination column
    const newStatus = over.id;
    console.log('Moving task from', task.status, 'to', newStatus);

    // If the status hasn't changed, don't do anything
    if (task.status === newStatus) {
      console.log('Status unchanged, no action needed');
      return;
    }

    try {
      console.log('Updating task status...');
      // Update the task status via API
      await tasksAPI.updateTask(task.id, { status: newStatus });
      
      // Show success message
      enqueueSnackbar(`Task "${task.title}" moved to ${newStatus}`, { 
        variant: 'success' 
      });

      // Invalidate and refetch the tasks data
      await queryClient.invalidateQueries('all-tasks');
      await queryClient.invalidateQueries('recent-tasks');
      await queryClient.invalidateQueries('dashboard');
      console.log('Task status updated successfully');
      
    } catch (error) {
      console.error('Error updating task status:', error);
      enqueueSnackbar('Failed to update task status. Please try again.', { 
        variant: 'error' 
      });
    } finally {
      setActiveTask(null);
    }
  };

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

  const getStatusIcon = (status) => {
    switch (status) {
      case 'done':
        return <CompletedIcon color="success" />;
      case 'in_progress':
        return <PendingIcon color="warning" />;
      default:
        return <TaskIcon color="action" />;
    }
  };

  // Sortable Task Card Component
  const SortableTaskCard = ({ task }) => {
    const {
      attributes,
      listeners,
      setNodeRef,
      transform,
      transition,
      isDragging,
    } = useSortable({ 
      id: task.id.toString(),
      data: {
        type: 'task',
        task: task,
      }
    });

    const style = {
      transform: CSS.Transform.toString(transform),
      transition: isDragging ? 'none' : transition,
      opacity: isDragging ? 0.9 : 1,
      zIndex: isDragging ? 1000 : 'auto',
      cursor: isDragging ? 'grabbing' : 'grab',
    };

    return (
      <div 
        ref={setNodeRef} 
        style={style} 
        {...attributes} 
        {...listeners}
        className={isDragging ? 'dragging' : ''}
      >
        <TaskCard task={task} />
      </div>
    );
  };

  // Task Card Component
  const TaskCard = ({ task }) => (
    <Card 
      sx={{ 
        mb: 1.5, 
        cursor: 'grab',
        transition: 'all 0.15s cubic-bezier(0.4, 0, 0.2, 1)',
        border: '1px solid',
        borderColor: 'divider',
        willChange: 'transform, box-shadow',
        '&:hover': {
          transform: 'translateY(-2px)',
          boxShadow: 4,
          borderColor: 'primary.main',
          transition: 'all 0.15s cubic-bezier(0.4, 0, 0.2, 1)'
        },
        '&:active': {
          cursor: 'grabbing',
          transform: 'scale(1.02)',
          boxShadow: 6,
          transition: 'all 0.1s cubic-bezier(0.4, 0, 0.2, 1)'
        }
      }}
      onClick={(e) => {
        // Only handle click if not dragging
        if (!e.defaultPrevented) {
          handleTaskClick(task);
        }
      }}
    >
          <CardContent sx={{ p: 2 }}>
            <Typography variant="h6" gutterBottom fontWeight="bold">
              {task.title}
            </Typography>
            
            {task.description && (
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                {task.description}
              </Typography>
            )}
            
            <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mb: 2 }}>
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
            
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
              <Typography variant="caption" color="text.secondary">
                {task.assigned_to_name}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {new Date(task.created_at).toLocaleDateString()}
              </Typography>
            </Box>
            
            {/* Start and End Dates */}
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1, mt: 1 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', flex: 1 }}>
                <Typography variant="caption" color="primary" fontWeight="bold">
                  Start
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {task.start_date ? new Date(task.start_date).toLocaleDateString() : 'Not set'}
                </Typography>
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', flex: 1 }}>
                <Typography variant="caption" color="error" fontWeight="bold">
                  End
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {task.end_date ? new Date(task.end_date).toLocaleDateString() : 'Not set'}
                </Typography>
              </Box>
            </Box>
          </CardContent>
        </Card>
  );

  // Status Column Component
  const StatusColumn = ({ status, label, icon, color }) => {
    const { setNodeRef, isOver } = useDroppable({
      id: status,
    });
    
    const tasks = statusFilter ? 
      (statusFilter === status ? getFilteredTasks() : []) : 
      getTasksByStatus(status);
    
    return (
      <Paper 
        ref={setNodeRef}
        sx={{ 
          flex: 1,
          minWidth: '280px',
          maxWidth: '320px',
          height: 'fit-content',
          minHeight: '600px',
          overflow: 'auto',
          p: 0,
          backgroundColor: isOver ? 'action.hover' : 'background.paper',
          border: isOver ? '2px dashed' : '1px solid',
          borderColor: isOver ? `${color}.main` : 'divider',
          transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
          willChange: 'border-color, background-color, transform',
          '&:hover': {
            boxShadow: 3,
            transform: 'translateY(-1px)',
            borderColor: `${color}.main`,
            transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)'
          }
        }}
      >
          <Box sx={{ 
            p: 2, 
            borderBottom: '1px solid',
            borderColor: 'divider',
            backgroundColor: `${color}.light`,
            borderRadius: '4px 4px 0 0'
          }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Box sx={{ display: 'flex', alignItems: 'center' }}>
                <Box sx={{ mr: 1, color: `${color}.main` }}>
                  {icon}
                </Box>
                <Typography variant="h6" fontWeight="bold" color={`${color}.dark`}>
                  {label}
                </Typography>
              </Box>
              <Chip 
                label={tasks.length} 
                size="small" 
                color={color}
                sx={{ 
                  fontWeight: 'bold',
                  minWidth: '24px',
                  height: '24px'
                }}
              />
            </Box>
          </Box>
          
          <Box sx={{ p: 2, minHeight: '500px' }}>
            <SortableContext items={tasks.map(task => task.id.toString())} strategy={verticalListSortingStrategy}>
              {tasks.length > 0 ? (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                  {tasks.map((task) => (
                    <SortableTaskCard key={task.id} task={task} />
                  ))}
                </Box>
              ) : (
                <Box sx={{ 
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  height: '200px',
                  color: 'text.secondary',
                  border: '2px dashed',
                  borderColor: 'divider',
                  borderRadius: 2,
                  backgroundColor: 'action.hover',
                  textAlign: 'center'
                }}>
                  <Box sx={{ mb: 1, opacity: 0.5 }}>
                    {icon}
                  </Box>
                  <Typography variant="body2">
                    {isOver ? 'Drop task here' : 'No tasks yet'}
                  </Typography>
                  <Typography variant="caption" sx={{ mt: 0.5 }}>
                    Drag tasks from other columns
                  </Typography>
                </Box>
              )}
            </SortableContext>
          </Box>
        </Paper>
    );
  };

  // Task Details Modal Component
  const TaskDetailsModal = () => {
    if (!selectedTask) return null;

    return (
      <Dialog 
        open={taskDetailsOpen} 
        onClose={handleCloseTaskDetails}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <TaskIcon color="primary" />
            <Typography variant="h6" fontWeight="bold">
              Task Details
            </Typography>
          </Box>
        </DialogTitle>
        
        <DialogContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3, mt: 2 }}>
            {/* Task Title */}
            <Box>
              <Typography variant="h5" fontWeight="bold" gutterBottom>
                {selectedTask.title}
              </Typography>
            </Box>

            {/* Task Description */}
            {selectedTask.description && (
              <Box>
                <Typography variant="h6" gutterBottom fontWeight="bold">
                  Description
                </Typography>
                <Typography variant="body1" color="text.secondary">
                  {selectedTask.description}
                </Typography>
              </Box>
            )}

            <Divider />

            {/* Task Information Grid */}
            <Grid container spacing={3}>
              <Grid item xs={12} sm={6}>
                <Typography variant="h6" gutterBottom fontWeight="bold">
                  Status
                </Typography>
                <Chip
                  label={selectedTask.status}
                  color={getStatusColor(selectedTask.status)}
                  variant="filled"
                  sx={{ mb: 2 }}
                />
              </Grid>
              
              <Grid item xs={12} sm={6}>
                <Typography variant="h6" gutterBottom fontWeight="bold">
                  Priority
                </Typography>
                <Chip
                  label={selectedTask.priority}
                  color={getPriorityColor(selectedTask.priority)}
                  variant="filled"
                  sx={{ mb: 2 }}
                />
              </Grid>

              <Grid item xs={12} sm={6}>
                <Typography variant="h6" gutterBottom fontWeight="bold">
                  Project
                </Typography>
                <Typography variant="body1" color="text.secondary">
                  {selectedTask.project_name || 'No project assigned'}
                </Typography>
              </Grid>

              <Grid item xs={12} sm={6}>
                <Typography variant="h6" gutterBottom fontWeight="bold">
                  Assigned To
                </Typography>
                <Typography variant="body1" color="text.secondary">
                  {selectedTask.assigned_to_name || 'Unassigned'}
                </Typography>
              </Grid>

              <Grid item xs={12} sm={6}>
                <Typography variant="h6" gutterBottom fontWeight="bold">
                  Created By
                </Typography>
                <Typography variant="body1" color="text.secondary">
                  {selectedTask.created_by_name || 'Unknown'}
                </Typography>
              </Grid>

              <Grid item xs={12} sm={6}>
                <Typography variant="h6" gutterBottom fontWeight="bold">
                  Created Date
                </Typography>
                <Typography variant="body1" color="text.secondary">
                  {new Date(selectedTask.created_at).toLocaleString()}
                </Typography>
              </Grid>

              {selectedTask.start_date && (
                <Grid item xs={12} sm={6}>
                  <Typography variant="h6" gutterBottom fontWeight="bold">
                    Start Date
                  </Typography>
                  <Typography variant="body1" color="text.secondary">
                    {new Date(selectedTask.start_date).toLocaleString()}
                  </Typography>
                </Grid>
              )}

              {selectedTask.end_date && (
                <Grid item xs={12} sm={6}>
                  <Typography variant="h6" gutterBottom fontWeight="bold">
                    End Date
                  </Typography>
                  <Typography variant="body1" color="text.secondary">
                    {new Date(selectedTask.end_date).toLocaleString()}
                  </Typography>
                </Grid>
              )}

              {selectedTask.due_date && (
                <Grid item xs={12} sm={6}>
                  <Typography variant="h6" gutterBottom fontWeight="bold">
                    Due Date
                  </Typography>
                  <Typography variant="body1" color="text.secondary">
                    {new Date(selectedTask.due_date).toLocaleString()}
                  </Typography>
                </Grid>
              )}

              {selectedTask.estimated_hours && (
                <Grid item xs={12} sm={6}>
                  <Typography variant="h6" gutterBottom fontWeight="bold">
                    Estimated Hours
                  </Typography>
                  <Typography variant="body1" color="text.secondary">
                    {selectedTask.estimated_hours} hours
                  </Typography>
                </Grid>
              )}

              <Grid item xs={12} sm={6}>
                <Typography variant="h6" gutterBottom fontWeight="bold">
                  Actual Hours
                </Typography>
                <Typography variant="body1" color="text.secondary">
                  {selectedTask.actual_hours || 0} hours
                </Typography>
              </Grid>

              <Grid item xs={12} sm={6}>
                <Typography variant="h6" gutterBottom fontWeight="bold">
                  Complexity
                </Typography>
                <Typography variant="body1" color="text.secondary">
                  {selectedTask.complexity || 'Not specified'}
                </Typography>
              </Grid>
            </Grid>

            <Divider />

            {/* Additional Information */}
            <Box>
              <Typography variant="h6" gutterBottom fontWeight="bold">
                Additional Information
              </Typography>
              <Grid container spacing={2}>
                <Grid item xs={12} sm={6}>
                  <Typography variant="body2" color="text.secondary">
                    <strong>Task ID:</strong> {selectedTask.id}
                  </Typography>
                </Grid>
                <Grid item xs={12} sm={6}>
                  <Typography variant="body2" color="text.secondary">
                    <strong>Last Updated:</strong> {new Date(selectedTask.updated_at).toLocaleString()}
                  </Typography>
                </Grid>
                <Grid item xs={12} sm={6}>
                  <Typography variant="body2" color="text.secondary">
                    <strong>Comments:</strong> {selectedTask.comments_count || 0}
                  </Typography>
                </Grid>
                <Grid item xs={12} sm={6}>
                  <Typography variant="body2" color="text.secondary">
                    <strong>Attachments:</strong> {selectedTask.attachments_count || 0}
                  </Typography>
                </Grid>
              </Grid>
            </Box>
          </Box>
        </DialogContent>
        
        <DialogActions sx={{ p: 3 }}>
          <Button onClick={handleCloseTaskDetails} variant="outlined">
            Close
          </Button>
        </DialogActions>
      </Dialog>
    );
  };

  return (
    <Box sx={{ 
      width: '100vw', 
      margin: '-24px -24px 0 -24px', // Negative margins to counteract Layout padding
      padding: '24px 24px 0 24px' // Restore padding only for header content
    }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 4 }}>
        <Box>
          <Typography variant="h4" fontWeight="bold">
            {getFilterTitle()}
          </Typography>
          {(statusFilter || assignedToFilter) && (
            <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
              Showing {getFilteredTasks().length} of {tasksData?.data?.count || 0} tasks
            </Typography>
          )}
        </Box>
        <Box sx={{ display: 'flex', gap: 2 }}>
          {(statusFilter || assignedToFilter) && (
            <Button
              variant="outlined"
              onClick={() => navigate('/tasks')}
              sx={{ mr: 1 }}
            >
              Show All Tasks
            </Button>
          )}
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={() => navigate('/dashboard')}
            sx={{ 
              background: 'linear-gradient(45deg, #2196F3 30%, #21CBF3 90%)',
              boxShadow: '0 3px 5px 2px rgba(33, 203, 243, .3)',
            }}
          >
            Create New Task
          </Button>
        </Box>
      </Box>

      {/* Error Messages */}
      {tasksError && (
        <Alert severity="error" sx={{ mb: 3 }}>
          Error loading tasks: {tasksError.message}
        </Alert>
      )}

      {/* Loading State */}
      {tasksLoading && (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
          <CircularProgress />
        </Box>
      )}

      {/* Kanban Board */}
      {!tasksLoading && !tasksError && (
        <Box sx={{ 
          width: '100%',
          overflow: 'hidden',
          backgroundColor: 'background.default',
          borderRadius: 2,
          p: 2
        }}>
          <Box sx={{ 
            display: 'flex', 
            justifyContent: 'space-between', 
            alignItems: 'center',
            mb: 3,
            p: 2,
            backgroundColor: 'background.paper',
            borderRadius: 2,
            boxShadow: 1
          }}>
            <Typography variant="h6" fontWeight="bold" color="primary">
              Total Tasks: {tasksData?.data?.count || 0}
            </Typography>
            <Box sx={{ display: 'flex', gap: 1 }}>
              {statusColumns.map((column) => (
                <Chip
                  key={column.key}
                  label={`${column.label}: ${getTasksByStatus(column.key).length}`}
                  size="small"
                  color={column.color}
                  variant="outlined"
                />
              ))}
            </Box>
          </Box>
          
          <DndContext 
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragStart={handleDragStart}
            onDragEnd={handleDragEnd}
          >
            <Box sx={{ 
              display: 'flex', 
              gap: 2, 
              width: '100%',
              minHeight: '70vh',
              overflow: 'auto',
              pb: 2
            }}>
              {statusFilter ? (
                // Show only the filtered column
                <StatusColumn
                  key={statusFilter}
                  status={statusFilter}
                  label={statusColumns.find(col => col.key === statusFilter)?.label || statusFilter}
                  icon={statusColumns.find(col => col.key === statusFilter)?.icon || <TaskIcon />}
                  color={statusColumns.find(col => col.key === statusFilter)?.color || 'primary'}
                />
              ) : (
                // Show all columns
                statusColumns.map((column) => (
                  <StatusColumn
                    key={column.key}
                    status={column.key}
                    label={column.label}
                    icon={column.icon}
                    color={column.color}
                  />
                ))
              )}
            </Box>
            
            <DragOverlay>
              {activeTask ? (
                <Card 
                  sx={{ 
                    opacity: 0.95,
                    transform: 'rotate(3deg) scale(1.05)',
                    boxShadow: '0 8px 32px rgba(0,0,0,0.3)',
                    border: '2px solid',
                    borderColor: 'primary.main',
                    maxWidth: '300px',
                    transition: 'all 0.1s cubic-bezier(0.4, 0, 0.2, 1)',
                    willChange: 'transform, opacity'
                  }}
                >
                  <CardContent sx={{ p: 2 }}>
                    <Typography variant="h6" fontWeight="bold">
                      {activeTask.title}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      Moving to new status...
                    </Typography>
                  </CardContent>
                </Card>
              ) : null}
            </DragOverlay>
          </DndContext>
        </Box>
      )}

      {/* Task Details Modal */}
      <TaskDetailsModal />
    </Box>
  );
};

export default Tasks;
