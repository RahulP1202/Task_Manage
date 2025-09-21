import React from 'react';
import { Box, Typography, Card, CardContent } from '@mui/material';
import { Person as ProfileIcon } from '@mui/icons-material';

const Profile = () => {
  return (
    <Box>
      <Typography variant="h4" gutterBottom fontWeight="bold">
        Profile
      </Typography>
      <Card>
        <CardContent sx={{ textAlign: 'center', py: 8 }}>
          <ProfileIcon sx={{ fontSize: 64, color: 'text.secondary', mb: 2 }} />
          <Typography variant="h6" color="text.secondary">
            Profile Management Coming Soon
          </Typography>
          <Typography variant="body2" color="text.secondary">
            This page will contain user profile management including personal information, 
            preferences, and account settings.
          </Typography>
        </CardContent>
      </Card>
    </Box>
  );
};

export default Profile;
