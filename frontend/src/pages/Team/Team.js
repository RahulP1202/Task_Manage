import React from 'react';
import {
  Box,
  Typography,
  Card,
  CardContent,
  Grid,
  Avatar,
  Chip,
  Divider,
  Link,
} from '@mui/material';
import {
  Group as TeamIcon,
  Email as EmailIcon,
  Person as PersonIcon,
  Work as WorkIcon,
} from '@mui/icons-material';
import { useQuery } from 'react-query';
import { useNavigate } from 'react-router-dom';
import { authAPI } from '../../services/api';

const Team = () => {
  const navigate = useNavigate();
  
  // Fetch all users
  const { data: usersData, isLoading: usersLoading, error: usersError } = useQuery(
    'all-users',
    authAPI.getUsers,
    {
      refetchInterval: 60000, // Refetch every minute
      retry: 1,
      onError: (error) => {
        console.error('Users API Error:', error);
      }
    }
  );

  const getRoleColor = (role) => {
    return 'default';
  };

  const getRoleLabel = (role) => {
    switch (role) {
      case 'scrum_master':
        return 'Scrum Master';
      case 'employee':
        return 'Employee';
      default:
        return 'Unknown';
    }
  };

  return (
    <Box>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 4 }}>
        <Avatar sx={{ bgcolor: 'primary.main', width: 48, height: 48 }}>
          <TeamIcon sx={{ fontSize: 28 }} />
        </Avatar>
        <Box>
          <Typography variant="h4" gutterBottom fontWeight="bold">
            Team Management
          </Typography>
          <Typography variant="body1" color="text.secondary">
            View and manage your team members ({usersData?.data?.count || 0} total)
          </Typography>
        </Box>
      </Box>

      {usersLoading ? (
        <Card>
          <CardContent sx={{ textAlign: 'center', py: 4 }}>
            <Typography>Loading team members...</Typography>
          </CardContent>
        </Card>
      ) : usersError ? (
        <Card>
          <CardContent sx={{ textAlign: 'center', py: 4 }}>
            <Typography color="error">Error loading team: {usersError.message}</Typography>
          </CardContent>
        </Card>
      ) : usersData?.data?.results?.length > 0 ? (
        <Grid container spacing={3}>
          {usersData.data.results.map((userItem) => (
            <Grid item xs={12} sm={6} md={4} lg={3} key={userItem.id}>
              <Box
                onClick={() => navigate(`/tasks?assigned_to=${userItem.id}`)}
                sx={{ 
                  display: 'block',
                  height: '100%',
                  cursor: 'pointer',
                  textDecoration: 'none',
                  '&:hover': {
                    textDecoration: 'none'
                  }
                }}
              >
                <Card 
                  sx={{ 
                    height: '100%',
                    transition: 'all 0.2s ease-in-out',
                    backgroundColor: 'transparent',
                    border: '1px solid #e0e0e0', // Light grey border
                    '&:hover': {
                      transform: 'translateY(-2px)',
                      boxShadow: 2,
                      backgroundColor: 'transparent',
                    }
                  }}
                >
                  <CardContent sx={{ p: 1.5 }}>
                    {/* Avatar and Name Section */}
                    <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', mb: 1.5 }}>
                      <Avatar 
                        sx={{ 
                          width: 45, 
                          height: 45, 
                          bgcolor: userItem.role === 'scrum_master' ? '#e3f2fd' : '#f3e5d0', // Light blue for scrum master, light brown for others
                          color: userItem.role === 'scrum_master' ? '#1976d2' : '#8d6e63', // Blue for scrum master, brown for others
                          mb: 1,
                          fontSize: '1.2rem',
                          fontWeight: 'bold'
                        }}
                      >
                        {userItem.first_name?.charAt(0) || userItem.email?.charAt(0) || 'U'}
                      </Avatar>
                      
                      <Typography 
                        variant="body2" 
                        fontWeight="bold" 
                        textAlign="center" 
                        gutterBottom
                        sx={{ color: 'text.primary' }} // Default text color
                      >
                        {userItem.first_name && userItem.last_name 
                          ? `${userItem.first_name} ${userItem.last_name}`
                          : userItem.email
                        }
                      </Typography>
                      
                      <Chip
                        label={getRoleLabel(userItem.role)}
                        size="small"
                        sx={{ 
                          mb: 1, 
                          fontSize: '0.7rem',
                          backgroundColor: 'grey.100',
                          color: 'text.secondary',
                          border: '1px solid #e0e0e0'
                        }}
                      />
                    </Box>

                    <Divider sx={{ mb: 1, borderColor: '#e0e0e0' }} />

                    {/* Contact Information */}
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                        <EmailIcon sx={{ fontSize: 14, color: 'text.secondary' }} />
                        <Typography 
                          variant="caption" 
                          noWrap 
                          sx={{ 
                            fontSize: '0.7rem',
                            color: 'text.secondary'
                          }}
                        >
                          {userItem.email}
                        </Typography>
                      </Box>
                      
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                        <WorkIcon sx={{ fontSize: 14, color: 'text.secondary' }} />
                        <Typography 
                          variant="caption" 
                          sx={{ 
                            fontSize: '0.7rem',
                            color: 'text.secondary'
                          }}
                        >
                          {getRoleLabel(userItem.role)}
                        </Typography>
                      </Box>
                    </Box>
                  </CardContent>
                </Card>
              </Box>
            </Grid>
          ))}
        </Grid>
      ) : (
        <Card>
          <CardContent sx={{ textAlign: 'center', py: 8 }}>
            <PersonIcon sx={{ fontSize: 64, color: 'text.secondary', mb: 2 }} />
            <Typography variant="h6" color="text.secondary">
              No team members found
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Team members will appear here once they register
            </Typography>
          </CardContent>
        </Card>
      )}
    </Box>
  );
};

export default Team;
