import axios from 'axios';

const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://127.0.0.1:8000/api';

// Create axios instance
const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000, // 10 second timeout
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to add auth token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('access_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor to handle token refresh
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;
      
      try {
        const refreshToken = localStorage.getItem('refresh_token');
        if (refreshToken) {
          const response = await axios.post(`${API_BASE_URL}/auth/token/refresh/`, {
            refresh: refreshToken,
          });
          
          const { access } = response.data;
          localStorage.setItem('access_token', access);
          
          // Retry original request
          originalRequest.headers.Authorization = `Bearer ${access}`;
          return api(originalRequest);
        }
      } catch (refreshError) {
        // Refresh failed, redirect to login
        localStorage.removeItem('access_token');
        localStorage.removeItem('refresh_token');
        window.location.href = '/login';
      }
    }
    
    return Promise.reject(error);
  }
);

// Auth API
export const authAPI = {
  login: (credentials) => api.post('/auth/login/', credentials),
  register: (userData) => api.post('/auth/register/', userData),
  refreshToken: (refresh) => api.post('/auth/token/refresh/', { refresh }),
  getProfile: () => api.get('/auth/profile/'),
  updateProfile: (data) => api.patch('/auth/profile/', data),
  getUserStats: () => api.get('/auth/stats/'),
  getUsers: () => api.get('/auth/users/'),
  getEmployees: () => api.get('/auth/users/?role=employee'),
  getDashboard: () => api.get('/auth/dashboard/'),
};

// Tasks API
export const tasksAPI = {
  getTasks: (params) => api.get('/tasks/', { params }),
  getTask: (id) => api.get(`/tasks/${id}/`),
  createTask: (data) => api.post('/tasks/', data),
  updateTask: (id, data) => api.patch(`/tasks/${id}/`, data),
  deleteTask: (id) => api.delete(`/tasks/${id}/`),
  getTaskStats: (id) => api.get(`/tasks/${id}/stats/`),
  bulkUpdateTasks: (data) => api.post('/tasks/bulk-update/', data),
  
  // Task comments
  getTaskComments: (taskId) => api.get(`/tasks/${taskId}/comments/`),
  createTaskComment: (taskId, data) => api.post(`/tasks/${taskId}/comments/`, data),
  
  // Task attachments
  getTaskAttachments: (taskId) => api.get(`/tasks/${taskId}/attachments/`),
  createTaskAttachment: (taskId, formData) => api.post(`/tasks/${taskId}/attachments/`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  }),
  
  // Time entries
  getTimeEntries: (params) => api.get('/tasks/time-entries/', { params }),
  createTimeEntry: (data) => api.post('/tasks/time-entries/', data),
  
  // Task history
  getTaskHistory: (taskId) => api.get(`/tasks/${taskId}/history/`),
  
  // Categories
  getCategories: () => api.get('/tasks/categories/'),
  createCategory: (data) => api.post('/tasks/categories/', data),
  updateCategory: (id, data) => api.patch(`/tasks/categories/${id}/`, data),
  deleteCategory: (id) => api.delete(`/tasks/categories/${id}/`),
};

// Projects API
export const projectsAPI = {
  getProjects: () => api.get('/auth/projects/'),
  getProject: (id) => api.get(`/auth/projects/${id}/`),
  createProject: (data) => api.post('/auth/projects/', data),
  updateProject: (id, data) => api.patch(`/auth/projects/${id}/`, data),
  deleteProject: (id) => api.delete(`/auth/projects/${id}/`),
};

// Analytics API
export const analyticsAPI = {
  // Dashboard and overview
  getDashboard: () => api.get('/analytics/dashboard/'),
  getSnapshots: (params) => api.get('/analytics/snapshots/', { params }),
  generateSnapshot: (data) => api.post('/analytics/snapshots/generate/', data),
  
  // Trends and insights
  getTaskTrends: (params) => api.get('/analytics/trends/tasks/', { params }),
  getProjectProgress: () => api.get('/analytics/trends/projects/'),
  getProductivityInsights: (params) => api.get('/analytics/insights/productivity/', { params }),
  
  // Team performance
  getTeamPerformance: () => api.get('/analytics/team/performance/'),
  
  // Alerts
  getAlerts: (params) => api.get('/analytics/alerts/', { params }),
  markAlertRead: (alertId) => api.post(`/analytics/alerts/${alertId}/read/`),
};


export default api;
