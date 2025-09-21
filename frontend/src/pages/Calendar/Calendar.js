import React, { useState } from 'react';
import {
  Box,
  Typography,
  Paper,
  Grid,
  Card,
  CardContent,
  Chip,
  Button,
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
  Avatar,
  Divider,
  Badge,
  Stack
} from '@mui/material';
import {
  CalendarToday as CalendarIcon,
  Add as AddIcon,
  ChevronLeft as ChevronLeftIcon,
  ChevronRight as ChevronRightIcon,
  Event as EventIcon,
  Assignment as TaskIcon,
  Person as PersonIcon,
  Schedule as ScheduleIcon,
  Today as TodayIcon,
  FilterList as FilterIcon
} from '@mui/icons-material';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { AdapterDateFns } from '@mui/x-date-pickers/AdapterDateFns';
import { useQuery } from 'react-query';
import { tasksAPI, authAPI } from '../../services/api';

const Calendar = () => {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [eventDialogOpen, setEventDialogOpen] = useState(false);
  const [taskDetailsOpen, setTaskDetailsOpen] = useState(false);
  const [selectedTask, setSelectedTask] = useState(null);
  const [newEvent, setNewEvent] = useState({
    title: '',
    description: '',
    date: new Date(),
    time: '',
    type: 'meeting',
    assigned_to: ''
  });

  // Fetch tasks for calendar view
  const { data: tasksData, isLoading: tasksLoading } = useQuery(
    'calendar-tasks',
    async () => {
      const response = await tasksAPI.getTasks({ 
        page: 1, 
        page_size: 100,
        ordering: '-created_at' 
      });
      return response.data;
    },
    {
      refetchInterval: 30000,
    }
  );

  // Fetch users for event assignment
  const { data: usersData } = useQuery(
    'calendar-users',
    () => authAPI.getUsers(),
    {
      refetchInterval: 60000,
    }
  );

  const getDaysInMonth = (date) => {
    const year = date.getFullYear();
    const month = date.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const daysInMonth = lastDay.getDate();
    const startingDayOfWeek = firstDay.getDay();

    const days = [];
    
    // Add empty cells for days before the first day of the month
    for (let i = 0; i < startingDayOfWeek; i++) {
      days.push(null);
    }
    
    // Add days of the month
    for (let day = 1; day <= daysInMonth; day++) {
      days.push(new Date(year, month, day));
    }
    
    // Add empty cells to complete the last row (ensure 7 days per row)
    const totalCells = days.length;
    const remainingCells = totalCells % 7;
    if (remainingCells !== 0) {
      for (let i = 0; i < (7 - remainingCells); i++) {
        days.push(null);
      }
    }
    
    return days;
  };

  const getTasksForDate = (date) => {
    if (!tasksData?.results) return [];
    
    const dateStr = date.toISOString().split('T')[0];
    return tasksData.results.filter(task => {
      // Check if task has start_date, end_date, or due_date that matches this date
      const startDate = task.start_date ? new Date(task.start_date).toISOString().split('T')[0] : null;
      const endDate = task.end_date ? new Date(task.end_date).toISOString().split('T')[0] : null;
      const dueDate = task.due_date ? new Date(task.due_date).toISOString().split('T')[0] : null;
      
      return startDate === dateStr || endDate === dateStr || dueDate === dateStr;
    });
  };

  const getEventsForDate = (date) => {
    // This would typically come from an events API
    // For now, we'll show tasks as events
    return getTasksForDate(date);
  };

  const handlePreviousMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1));
  };

  const handleNextMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1));
  };

  const handleDateClick = (date) => {
    setSelectedDate(date);
    setNewEvent(prev => ({ ...prev, date }));
  };

  const handleTaskClick = (task) => {
    setSelectedTask(task);
    setTaskDetailsOpen(true);
  };

  const handleCreateEvent = () => {
    setEventDialogOpen(true);
  };

  const handleCloseEventDialog = () => {
    setEventDialogOpen(false);
    setNewEvent({
      title: '',
      description: '',
      date: new Date(),
      time: '',
      type: 'meeting',
      assigned_to: ''
    });
  };

  const handleSaveEvent = () => {
    // Here you would typically save the event to your backend
    console.log('New event:', newEvent);
    handleCloseEventDialog();
  };

  const getEventTypeColor = (type) => {
    switch (type) {
      case 'meeting':
        return 'primary';
      case 'deadline':
        return 'error';
      case 'task':
        return 'warning';
      default:
        return 'default';
    }
  };

  const getEventTypeIcon = (type) => {
    switch (type) {
      case 'meeting':
        return <EventIcon />;
      case 'deadline':
        return <ScheduleIcon />;
      case 'task':
        return <TaskIcon />;
      default:
        return <EventIcon />;
    }
  };

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  const days = getDaysInMonth(currentDate);
  const events = getEventsForDate(selectedDate);

  return (
    <LocalizationProvider dateAdapter={AdapterDateFns}>
      <Box sx={{ minHeight: '100vh', backgroundColor: '#ffffff' }}>
        {/* Top Navigation Bar */}
        <Box sx={{ 
          display: 'flex', 
          justifyContent: 'space-between', 
          alignItems: 'center', 
          p: 3,
          borderBottom: '1px solid #e0e0e0',
          backgroundColor: '#ffffff'
        }}>
          {/* Search Bar */}
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <TextField
              placeholder="Search tasks, projects..."
              variant="outlined"
              size="small"
              sx={{
                width: 300,
                '& .MuiOutlinedInput-root': {
                  borderRadius: 2,
                  backgroundColor: '#f8f9fa',
                  '& fieldset': {
                    borderColor: '#e0e0e0',
                  },
                  '&:hover fieldset': {
                    borderColor: '#bdbdbd',
                  },
                }
              }}
              InputProps={{
                startAdornment: (
                  <Box sx={{ display: 'flex', alignItems: 'center', mr: 1 }}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                      <path d="M21 21L16.514 16.506L21 21ZM19 10.5C19 15.194 15.194 19 10.5 19C5.806 19 2 15.194 2 10.5C2 5.806 5.806 2 10.5 2C15.194 2 19 5.806 19 10.5Z" stroke="#666" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                    </svg>
                  </Box>
                ),
              }}
            />
          </Box>

          {/* Right Side - Quick Add and User Icons */}
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <Button
              variant="contained"
              startIcon={<AddIcon />}
              sx={{
                backgroundColor: '#424242',
                color: 'white',
                textTransform: 'none',
                px: 3,
                py: 1,
                borderRadius: 2,
                '&:hover': {
                  backgroundColor: '#616161'
                }
              }}
            >
              Quick Add
            </Button>
            
            {/* User Profile Icon */}
            <IconButton sx={{ color: '#666' }}>
              <Avatar sx={{ width: 32, height: 32, backgroundColor: '#e0e0e0' }}>
                <PersonIcon sx={{ color: '#666' }} />
              </Avatar>
            </IconButton>
          </Box>
        </Box>

        {/* Main Content */}
        <Box sx={{ display: 'flex', p: 3, gap: 3 }}>
          {/* Main Calendar */}
          <Box sx={{ flex: 1 }}>
            {/* Calendar Controls */}
            <Box sx={{ 
              display: 'flex', 
              justifyContent: 'space-between', 
              alignItems: 'center', 
              mb: 3
            }}>
              {/* Navigation Controls */}
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <Button
                  variant="contained"
                  onClick={handlePreviousMonth}
                  sx={{ 
                    minWidth: 40,
                    height: 40,
                    backgroundColor: '#424242',
                    borderRadius: 1,
                    '&:hover': { backgroundColor: '#616161' }
                  }}
                >
                  <ChevronLeftIcon />
                </Button>
                <Button
                  variant="contained"
                  onClick={handleNextMonth}
                  sx={{ 
                    minWidth: 40,
                    height: 40,
                    backgroundColor: '#424242',
                    borderRadius: 1,
                    '&:hover': { backgroundColor: '#616161' }
                  }}
                >
                  <ChevronRightIcon />
                </Button>
                <Button
                  variant="outlined"
                  onClick={() => setCurrentDate(new Date())}
                  sx={{ 
                    ml: 1,
                    backgroundColor: '#f5f5f5',
                    borderColor: '#e0e0e0',
                    color: '#424242',
                    textTransform: 'none',
                    px: 2,
                    borderRadius: 1,
                    '&:hover': {
                      backgroundColor: '#eeeeee',
                      borderColor: '#bdbdbd'
                    }
                  }}
                >
                  today
                </Button>
              </Box>

              {/* Month/Year Display */}
              <Typography variant="h4" fontWeight="bold" color="text.primary">
                {monthNames[currentDate.getMonth()]} {currentDate.getFullYear()}
              </Typography>

              {/* View Toggle */}
              <Box sx={{ display: 'flex', backgroundColor: '#f5f5f5', borderRadius: 1 }}>
                <Button
                  variant="contained"
                  size="small"
                  sx={{ 
                    backgroundColor: '#424242',
                    color: 'white',
                    textTransform: 'none',
                    px: 2,
                    py: 1,
                    borderRadius: 1,
                    '&:hover': { backgroundColor: '#616161' }
                  }}
                >
                  month
                </Button>
                <Button
                  variant="text"
                  size="small"
                  sx={{ 
                    color: '#424242',
                    textTransform: 'none',
                    px: 2,
                    py: 1,
                    borderRadius: 1,
                    '&:hover': { backgroundColor: '#eeeeee' }
                  }}
                >
                  week
                </Button>
                <Button
                  variant="text"
                  size="small"
                  sx={{ 
                    color: '#424242',
                    textTransform: 'none',
                    px: 2,
                    py: 1,
                    borderRadius: 1,
                    '&:hover': { backgroundColor: '#eeeeee' }
                  }}
                >
                  day
                </Button>
              </Box>
            </Box>

            {/* Calendar Grid */}
            <Box>
            {/* Day Headers */}
            <Grid container spacing={0} sx={{ mb: 1 }}>
              {dayNames.map((day) => (
                <Grid item xs={12/7} key={day} sx={{ textAlign: 'center', py: 2, borderBottom: '1px solid #e0e0e0' }}>
                  <Typography 
                    variant="body2" 
                    fontWeight="bold" 
                    sx={{ 
                      color: '#2196f3',
                      fontSize: '0.875rem'
                    }}
                  >
                    {day}
                  </Typography>
                </Grid>
              ))}
            </Grid>

              {/* Calendar Days */}
              <Grid container spacing={0}>
                {days.map((day, index) => {
                  if (!day) {
                    return <Grid item xs={12/7} key={index} sx={{ 
                      aspectRatio: '1', 
                      minHeight: 80,
                      p: 0.3, 
                      border: '1px solid #e0e0e0' 
                    }} />;
                  }

                  const dayEvents = getEventsForDate(day);
                  const isToday = day.toDateString() === new Date().toDateString();
                  const isSelected = day.toDateString() === selectedDate.toDateString();
                  const isCurrentMonth = day.getMonth() === currentDate.getMonth();

                  return (
                    <Grid 
                      item 
                      xs={12/7}
                      key={day.getTime()} 
                      sx={{ 
                        aspectRatio: '1',
                        minHeight: 80,
                        p: 0.3, 
                        border: '1px solid #e0e0e0',
                        borderTop: 'none',
                        borderLeft: index % 7 === 0 ? '1px solid #e0e0e0' : 'none'
                      }}
                    >
                      <Box
                        sx={{
                          height: '100%',
                          p: 0.5,
                          cursor: 'pointer',
                          backgroundColor: isToday ? '#fff3e0' : 'transparent',
                          transition: 'all 0.2s ease-in-out',
                          '&:hover': {
                            backgroundColor: '#f5f5f5',
                          },
                        }}
                        onClick={() => handleDateClick(day)}
                      >
                        <Typography
                          variant="body2"
                          fontWeight="medium"
                          color={isCurrentMonth ? '#333' : '#bdbdbd'}
                          sx={{ 
                            fontSize: '0.75rem',
                            mb: 0.5
                          }}
                        >
                          {day.getDate()}
                        </Typography>
                        
                        {/* Events for this day */}
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.2 }}>
                          {dayEvents.slice(0, 2).map((event, eventIndex) => {
                            const getPriorityColor = (priority) => {
                              switch (priority) {
                                case 'high': return '#ff9800';
                                case 'urgent': return '#f44336';
                                case 'medium': return '#ffc107';
                                case 'low': return '#4caf50';
                                default: return '#9e9e9e';
                              }
                            };

                            return (
                              <Box 
                                key={eventIndex} 
                                sx={{ 
                                  cursor: 'pointer',
                                  transition: 'all 0.2s ease-in-out',
                                  '&:hover': {
                                    transform: 'scale(1.02)',
                                  }
                                }}
                                onClick={() => handleTaskClick(event)}
                              >
                                <Typography 
                                  variant="caption" 
                                  sx={{ 
                                    fontSize: '0.6rem',
                                    display: 'block',
                                    mb: 0.2,
                                    color: '#333',
                                    fontWeight: 'medium'
                                  }}
                                >
                                  {event.title.length > 12 ? event.title.substring(0, 12) + '...' : event.title}
                                </Typography>
                                <Chip
                                  label={event.priority}
                                  size="small"
                                  sx={{ 
                                    fontSize: '0.5rem',
                                    height: 14,
                                    backgroundColor: getPriorityColor(event.priority),
                                    color: 'white',
                                    '& .MuiChip-label': {
                                      px: 0.3,
                                      fontWeight: 'medium'
                                    }
                                  }}
                                />
                              </Box>
                            );
                          })}
                          {dayEvents.length > 2 && (
                            <Typography 
                              variant="caption" 
                              color="text.secondary"
                              sx={{ 
                                fontSize: '0.6rem',
                                fontWeight: 'medium',
                                textAlign: 'center',
                                mt: 0.2
                              }}
                            >
                              +{dayEvents.length - 2} more
                            </Typography>
                          )}
                        </Box>
                      </Box>
                    </Grid>
                  );
                })}
              </Grid>
            </Box>
          </Box>

          {/* Right Sidebar */}
          <Box sx={{ width: 350, display: 'flex', flexDirection: 'column', gap: 3 }}>
            {/* This Month Card */}
            <Paper sx={{ 
              p: 3, 
              borderRadius: 2,
              boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
              border: '1px solid #e0e0e0'
            }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
                <CalendarIcon sx={{ color: '#666' }} />
                <Typography variant="h6" fontWeight="bold">
                  This Month
                </Typography>
              </Box>
              
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Typography variant="body2" color="text.secondary">
                  Total Tasks: <strong>{tasksData?.results?.length || 0}</strong>
                </Typography>
                <Typography variant="body2" color="success.main">
                  Completed: <strong>{tasksData?.results?.filter(task => task.status === 'done').length || 0}</strong>
                </Typography>
                <Typography variant="body2" color="info.main">
                  In Progress: <strong>{tasksData?.results?.filter(task => task.status === 'in_progress').length || 0}</strong>
                </Typography>
                <Typography variant="body2" color="error.main">
                  Overdue: <strong>{tasksData?.results?.filter(task => {
                    if (!task.due_date) return false;
                    return new Date(task.due_date) < new Date() && task.status !== 'done';
                  }).length || 0}</strong>
                </Typography>
              </Box>
            </Paper>

            {/* Running Tasks Card */}
            <Paper sx={{ 
              p: 3, 
              borderRadius: 2,
              boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
              border: '1px solid #e0e0e0'
            }}>
              <Typography variant="h6" fontWeight="bold" gutterBottom>
                Running Tasks
              </Typography>
              
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                {(() => {
                  // Get running tasks (in progress)
                  const runningTasks = tasksData?.results?.filter(task => task.status === 'in_progress').slice(0, 3) || [];

                  if (runningTasks.length === 0) {
                    return (
                      <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center', py: 2 }}>
                        No running tasks
                      </Typography>
                    );
                  }

                  return runningTasks.map((task, index) => {
                    const taskDate = new Date(task.due_date || task.start_date || task.end_date);
                    const getPriorityColor = (priority) => {
                      switch (priority) {
                        case 'high': return '#ff9800';
                        case 'urgent': return '#f44336';
                        case 'medium': return '#ffc107';
                        case 'low': return '#4caf50';
                        default: return '#9e9e9e';
                      }
                    };

                    return (
                      <Box key={index} sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                        <Box sx={{ 
                          width: 8, 
                          height: 8, 
                          borderRadius: '50%', 
                          backgroundColor: '#2196f3' 
                        }} />
                        <Box sx={{ flex: 1 }}>
                          <Typography variant="body2" fontWeight="medium">
                            {task.due_date || task.start_date || task.end_date 
                              ? taskDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
                              : 'No date'
                            }
                          </Typography>
                          <Typography variant="body2" color="text.secondary">
                            {task.title.length > 12 ? task.title.substring(0, 12) + '...' : task.title}
                          </Typography>
                        </Box>
                        <Box sx={{ display: 'flex', gap: 0.5 }}>
                          <Chip
                            label={task.priority}
                            size="small"
                            sx={{ 
                              fontSize: '0.6rem',
                              height: 16,
                              backgroundColor: getPriorityColor(task.priority),
                              color: 'white',
                              '& .MuiChip-label': {
                                px: 0.5,
                                fontWeight: 'medium'
                              }
                            }}
                          />
                          <Chip
                            label="running"
                            size="small"
                            sx={{ 
                              fontSize: '0.6rem',
                              height: 16,
                              backgroundColor: '#2196f3',
                              color: 'white',
                              '& .MuiChip-label': {
                                px: 0.5,
                                fontWeight: 'medium'
                              }
                            }}
                          />
                        </Box>
                      </Box>
                    );
                  });
                })()}
              </Box>
            </Paper>

            {/* Upcoming Tasks Card */}
            <Paper sx={{ 
              p: 3, 
              borderRadius: 2,
              boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
              border: '1px solid #e0e0e0'
            }}>
              <Typography variant="h6" fontWeight="bold" gutterBottom>
                Upcoming Tasks
              </Typography>
              
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                {(() => {
                  // Get upcoming tasks (not started - todo status or tasks without due date)
                  const upcomingTasks = tasksData?.results?.filter(task => {
                    // Only show tasks that are not started (todo status)
                    if (task.status !== 'todo') return false;
                    
                    // Show tasks without dates or tasks due in the next 7 days
                    if (!task.due_date && !task.start_date && !task.end_date) return true;
                    const taskDate = new Date(task.due_date || task.start_date || task.end_date);
                    const today = new Date();
                    const nextWeek = new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000);
                    return taskDate >= today && taskDate <= nextWeek;
                  }).slice(0, 3) || [];

                  if (upcomingTasks.length === 0) {
                    return (
                      <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center', py: 2 }}>
                        No upcoming tasks
                      </Typography>
                    );
                  }

                  return upcomingTasks.map((task, index) => {
                    const taskDate = new Date(task.due_date || task.start_date || task.end_date);
                    const getPriorityColor = (priority) => {
                      switch (priority) {
                        case 'high': return '#ff9800';
                        case 'urgent': return '#f44336';
                        case 'medium': return '#ffc107';
                        case 'low': return '#4caf50';
                        default: return '#9e9e9e';
                      }
                    };

                    return (
                      <Box key={index} sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                        <Box sx={{ 
                          width: 8, 
                          height: 8, 
                          borderRadius: '50%', 
                          backgroundColor: '#2196f3' 
                        }} />
                        <Box sx={{ flex: 1 }}>
                          <Typography variant="body2" fontWeight="medium">
                            {task.due_date || task.start_date || task.end_date 
                              ? taskDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
                              : 'No date'
                            }
                          </Typography>
                          <Typography variant="body2" color="text.secondary">
                            {task.title.length > 12 ? task.title.substring(0, 12) + '...' : task.title}
                          </Typography>
                        </Box>
                        <Box sx={{ display: 'flex', gap: 0.5 }}>
                          <Chip
                            label={task.priority}
                            size="small"
                            sx={{ 
                              fontSize: '0.6rem',
                              height: 16,
                              backgroundColor: getPriorityColor(task.priority),
                              color: 'white',
                              '& .MuiChip-label': {
                                px: 0.5,
                                fontWeight: 'medium'
                              }
                            }}
                          />
                          <Chip
                            label="upcoming"
                            size="small"
                            sx={{ 
                              fontSize: '0.6rem',
                              height: 16,
                              backgroundColor: '#9e9e9e',
                              color: 'white',
                              '& .MuiChip-label': {
                                px: 0.5,
                                fontWeight: 'medium'
                              }
                            }}
                          />
                        </Box>
                      </Box>
                    );
                  });
                })()}
              </Box>
            </Paper>

            {/* Projects Card */}
            <Paper sx={{ 
              p: 3, 
              borderRadius: 2,
              boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
              border: '1px solid #e0e0e0'
            }}>
              <Typography variant="h6" fontWeight="bold" gutterBottom>
                Projects
              </Typography>
              
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                {(() => {
                  // Group tasks by project
                  const projectGroups = tasksData?.results?.reduce((acc, task) => {
                    const projectName = task.project_name || 'No Project';
                    if (!acc[projectName]) {
                      acc[projectName] = [];
                    }
                    acc[projectName].push(task);
                    return acc;
                  }, {}) || {};

                  const projectColors = ['#2196f3', '#4caf50', '#ff9800', '#e91e63', '#9c27b0'];
                  const projects = Object.entries(projectGroups).slice(0, 3);

                  if (projects.length === 0) {
                    return (
                      <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center', py: 2 }}>
                        No projects found
                      </Typography>
                    );
                  }

                  return projects.map(([projectName, tasks], index) => (
                    <Box key={index} sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                      <Box sx={{ 
                        width: 8, 
                        height: 8, 
                        borderRadius: '50%', 
                        backgroundColor: projectColors[index % projectColors.length]
                      }} />
                      <Typography variant="body2" color="text.secondary" sx={{ 
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                        flex: 1
                      }}>
                        {projectName.length > 15 ? projectName.substring(0, 15) + '...' : projectName}
                      </Typography>
                      <Typography variant="body2" fontWeight="bold" color="text.primary">
                        {tasks.length}
                      </Typography>
                    </Box>
                  ));
                })()}
              </Box>
            </Paper>
          </Box>
        </Box>

        {/* Create Event Dialog */}
        <Dialog 
          open={eventDialogOpen} 
          onClose={handleCloseEventDialog} 
          maxWidth="sm" 
          fullWidth
          PaperProps={{
            sx: {
              borderRadius: 3,
              boxShadow: '0 20px 40px rgba(0,0,0,0.15)'
            }
          }}
        >
          <DialogTitle sx={{ 
            background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
            color: 'white',
            borderRadius: '12px 12px 0 0'
          }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
              <Avatar sx={{ bgcolor: 'rgba(255,255,255,0.2)', width: 40, height: 40 }}>
                <AddIcon />
              </Avatar>
              <Box>
                <Typography variant="h6" fontWeight="bold">
                  Create New Event
                </Typography>
                <Typography variant="body2" sx={{ opacity: 0.9 }}>
                  Schedule a new event or meeting
                </Typography>
              </Box>
            </Box>
          </DialogTitle>
          
          <DialogContent sx={{ p: 4 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
              <TextField
                label="Event Title"
                value={newEvent.title}
                onChange={(e) => setNewEvent(prev => ({ ...prev, title: e.target.value }))}
                fullWidth
                required
                variant="outlined"
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
              />
              
              <TextField
                label="Description"
                value={newEvent.description}
                onChange={(e) => setNewEvent(prev => ({ ...prev, description: e.target.value }))}
                fullWidth
                multiline
                rows={3}
                variant="outlined"
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
              />
              
              <DatePicker
                label="Date"
                value={newEvent.date}
                onChange={(date) => setNewEvent(prev => ({ ...prev, date }))}
                renderInput={(params) => (
                  <TextField 
                    {...params} 
                    fullWidth 
                    variant="outlined"
                    sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
                  />
                )}
              />
              
              <TextField
                label="Time"
                type="time"
                value={newEvent.time}
                onChange={(e) => setNewEvent(prev => ({ ...prev, time: e.target.value }))}
                fullWidth
                InputLabelProps={{ shrink: true }}
                variant="outlined"
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
              />
              
              <FormControl fullWidth>
                <InputLabel>Event Type</InputLabel>
                <Select
                  value={newEvent.type}
                  onChange={(e) => setNewEvent(prev => ({ ...prev, type: e.target.value }))}
                  label="Event Type"
                  variant="outlined"
                  sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
                >
                  <MenuItem value="meeting">Meeting</MenuItem>
                  <MenuItem value="deadline">Deadline</MenuItem>
                  <MenuItem value="task">Task</MenuItem>
                </Select>
              </FormControl>
              
              {usersData?.data?.results && (
                <FormControl fullWidth>
                  <InputLabel>Assign To</InputLabel>
                  <Select
                    value={newEvent.assigned_to}
                    onChange={(e) => setNewEvent(prev => ({ ...prev, assigned_to: e.target.value }))}
                    label="Assign To"
                    variant="outlined"
                    sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
                  >
                    {usersData.data.results.map((user) => (
                      <MenuItem key={user.id} value={user.id}>
                        {user.first_name} {user.last_name} ({user.email})
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              )}
            </Box>
          </DialogContent>
          
          <DialogActions sx={{ p: 4, pt: 0 }}>
            <Button 
              onClick={handleCloseEventDialog} 
              variant="outlined"
              sx={{ 
                borderRadius: 2,
                px: 3,
                py: 1
              }}
            >
              Cancel
            </Button>
            <Button 
              onClick={handleSaveEvent} 
              variant="contained"
              sx={{ 
                borderRadius: 2,
                px: 3,
                py: 1,
                background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                '&:hover': {
                  background: 'linear-gradient(135deg, #5a6fd8 0%, #6a4190 100%)'
                }
              }}
            >
              Create Event
            </Button>
          </DialogActions>
        </Dialog>

        {/* Task Details Dialog */}
        <Dialog 
          open={taskDetailsOpen} 
          onClose={() => setTaskDetailsOpen(false)} 
          maxWidth="sm" 
          fullWidth
          PaperProps={{
            sx: {
              borderRadius: 3,
              boxShadow: '0 20px 40px rgba(0,0,0,0.15)'
            }
          }}
        >
          {selectedTask && (
            <>
              <DialogTitle sx={{ 
                background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                color: 'white',
                borderRadius: '12px 12px 0 0'
              }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                  <Avatar sx={{ bgcolor: 'rgba(255,255,255,0.2)', width: 40, height: 40 }}>
                    <TaskIcon />
                  </Avatar>
                  <Box>
                    <Typography variant="h6" fontWeight="bold">
                      {selectedTask.title}
                    </Typography>
                    <Typography variant="body2" sx={{ opacity: 0.9 }}>
                      Task Details
                    </Typography>
                  </Box>
                </Box>
              </DialogTitle>
              
              <DialogContent sx={{ p: 4 }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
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
                  
                  <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
                    <Chip
                      label={`Priority: ${selectedTask.priority}`}
                      color={selectedTask.priority === 'high' ? 'error' : selectedTask.priority === 'medium' ? 'warning' : 'default'}
                      variant="outlined"
                    />
                    <Chip
                      label={`Status: ${selectedTask.status}`}
                      color={selectedTask.status === 'done' ? 'success' : selectedTask.status === 'in_progress' ? 'warning' : 'default'}
                      variant="outlined"
                    />
                  </Box>
                  
                  <Box>
                    <Typography variant="h6" gutterBottom fontWeight="bold">
                      Dates
                    </Typography>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                      {selectedTask.start_date && (
                        <Typography variant="body2">
                          <strong>Start Date:</strong> {new Date(selectedTask.start_date).toLocaleDateString()}
                        </Typography>
                      )}
                      {selectedTask.end_date && (
                        <Typography variant="body2">
                          <strong>End Date:</strong> {new Date(selectedTask.end_date).toLocaleDateString()}
                        </Typography>
                      )}
                      {selectedTask.due_date && (
                        <Typography variant="body2">
                          <strong>Due Date:</strong> {new Date(selectedTask.due_date).toLocaleDateString()}
                        </Typography>
                      )}
                    </Box>
                  </Box>
                  
                  <Box>
                    <Typography variant="h6" gutterBottom fontWeight="bold">
                      Assignment
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      <strong>Assigned to:</strong> {selectedTask.assigned_to_name}
                    </Typography>
                    {selectedTask.project_name && (
                      <Typography variant="body2" color="text.secondary">
                        <strong>Project:</strong> {selectedTask.project_name}
                      </Typography>
                    )}
                  </Box>
                </Box>
              </DialogContent>
              
              <DialogActions sx={{ p: 4, pt: 0 }}>
                <Button 
                  onClick={() => setTaskDetailsOpen(false)} 
                  variant="contained"
                  sx={{ 
                    borderRadius: 2,
                    px: 3,
                    py: 1,
                    background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                    '&:hover': {
                      background: 'linear-gradient(135deg, #5a6fd8 0%, #6a4190 100%)'
                    }
                  }}
                >
                  Close
                </Button>
              </DialogActions>
            </>
          )}
        </Dialog>

        {/* Floating Action Button */}
        <Tooltip title="Add Event" placement="left">
          <Fab
            sx={{
              position: 'fixed',
              bottom: 24,
              right: 24,
              backgroundColor: '#424242',
              '&:hover': {
                backgroundColor: '#616161',
                transform: 'scale(1.05)'
              },
              transition: 'all 0.3s ease-in-out',
              boxShadow: '0 4px 12px rgba(0,0,0,0.2)'
            }}
            onClick={handleCreateEvent}
          >
            <AddIcon />
          </Fab>
        </Tooltip>
      </Box>
    </LocalizationProvider>
  );
};

export default Calendar;
