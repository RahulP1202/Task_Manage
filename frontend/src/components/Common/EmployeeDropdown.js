import React, { useState } from 'react';
import {
  Box,
  Button,
  Menu,
  MenuItem,
  ListItemIcon,
  ListItemText,
  Avatar,
  Typography,
  Chip,
  CircularProgress,
  Alert,
} from '@mui/material';
import {
  People as PeopleIcon,
  Person as PersonIcon,
  ExpandMore as ExpandMoreIcon,
} from '@mui/icons-material';
import { useQuery } from 'react-query';
import { authAPI } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';

const EmployeeDropdown = () => {
  const { user } = useAuth();
  const [anchorEl, setAnchorEl] = useState(null);
  const open = Boolean(anchorEl);

  // Only show for Scrum Masters
  if (!user?.is_scrum_master) {
    return null;
  }

  // Fetch all users list
  const { data: usersData, isLoading, error } = useQuery(
    'users-list',
    authAPI.getUsers,
    {
      enabled: user?.is_scrum_master,
      refetchInterval: 60000, // Refetch every minute
      retry: 1,
      onError: (error) => {
        console.error('Users API Error:', error);
      }
    }
  );

  const handleClick = (event) => {
    setAnchorEl(event.currentTarget);
  };

  const handleClose = () => {
    setAnchorEl(null);
  };

  const handleUserSelect = (selectedUser) => {
    console.log('Selected user:', selectedUser);
    // You can add functionality here to view user details, assign tasks, etc.
    handleClose();
  };

  const users = usersData?.results || usersData || [];

  return (
    <Box>
      <Button
        id="employee-dropdown-button"
        aria-controls={open ? 'employee-dropdown-menu' : undefined}
        aria-haspopup="true"
        aria-expanded={open ? 'true' : undefined}
        onClick={handleClick}
        variant="outlined"
        startIcon={<PeopleIcon />}
        endIcon={<ExpandMoreIcon />}
        sx={{
          minWidth: 200,
          justifyContent: 'space-between',
          textTransform: 'none',
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Typography variant="body2" fontWeight="medium">
            Users
          </Typography>
          <Chip
            label={users.length}
            size="small"
            color="primary"
            variant="outlined"
          />
        </Box>
      </Button>

      <Menu
        id="employee-dropdown-menu"
        anchorEl={anchorEl}
        open={open}
        onClose={handleClose}
        MenuListProps={{
          'aria-labelledby': 'employee-dropdown-button',
        }}
        PaperProps={{
          sx: {
            maxHeight: 400,
            minWidth: 300,
            maxWidth: 400,
          }
        }}
      >
        <Box sx={{ p: 2, borderBottom: 1, borderColor: 'divider' }}>
          <Typography variant="h6" fontWeight="bold">
            Registered Users
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {users.length} user{users.length !== 1 ? 's' : ''} registered
          </Typography>
        </Box>

        {isLoading && (
          <Box sx={{ display: 'flex', justifyContent: 'center', p: 2 }}>
            <CircularProgress size={24} />
          </Box>
        )}

        {error && (
          <Box sx={{ p: 2 }}>
            <Alert severity="error" size="small">
              Failed to load users
            </Alert>
          </Box>
        )}

        {!isLoading && !error && users.length === 0 && (
          <Box sx={{ p: 2, textAlign: 'center' }}>
            <Typography variant="body2" color="text.secondary">
              No users registered yet
            </Typography>
          </Box>
        )}

        {!isLoading && !error && users.length > 0 && (
          <Box sx={{ maxHeight: 300, overflow: 'auto' }}>
            {users.map((user) => (
              <MenuItem
                key={user.id}
                onClick={() => handleUserSelect(user)}
                sx={{
                  py: 1.5,
                  px: 2,
                  '&:hover': {
                    backgroundColor: 'action.hover',
                  }
                }}
              >
                <ListItemIcon>
                  <Avatar
                    sx={{
                      width: 32,
                      height: 32,
                      bgcolor: user.role === 'scrum_master' ? 'secondary.main' : 'primary.main',
                      fontSize: '0.875rem',
                    }}
                  >
                    {user.first_name?.[0]}{user.last_name?.[0]}
                  </Avatar>
                </ListItemIcon>
                <ListItemText
                  primary={
                    <Typography variant="body2" fontWeight="medium">
                      {user.full_name}
                    </Typography>
                  }
                  secondary={
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                      <Typography variant="caption" color="text.secondary">
                        {user.email}
                      </Typography>
                      <Box sx={{ display: 'flex', gap: 1 }}>
                        <Chip
                          label={user.department || 'No Department'}
                          size="small"
                          variant="outlined"
                          color="default"
                        />
                        <Chip
                          label={user.role === 'scrum_master' ? 'Scrum Master' : 'Employee'}
                          size="small"
                          variant="outlined"
                          color={user.role === 'scrum_master' ? 'secondary' : 'primary'}
                        />
                      </Box>
                    </Box>
                  }
                />
              </MenuItem>
            ))}
          </Box>
        )}

        <Box sx={{ p: 2, borderTop: 1, borderColor: 'divider', textAlign: 'center' }}>
          <Typography variant="caption" color="text.secondary">
            Click on a user to view details
          </Typography>
        </Box>
      </Menu>
    </Box>
  );
};

export default EmployeeDropdown;
