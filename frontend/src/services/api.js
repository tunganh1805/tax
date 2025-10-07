import axios from 'axios';
import logger from '../utils/logger.js';

// Cấu hình axios
const API_BASE_URL = 'http://localhost:8000';

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Interceptor để thêm token vào header
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('authToken');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    logger.error('API Request Error:', error);
    return Promise.reject(error);
  }
);

// Interceptor để xử lý response
api.interceptors.response.use(
  (response) => {
    return response;
  },
  (error) => {
    logger.error('API Response Error:', error.response?.data || error.message);
    
    // Xử lý lỗi 401 - Unauthorized
    if (error.response?.status === 401) {
      localStorage.removeItem('authToken');
      localStorage.removeItem('user');
      window.location.href = '/login';
    }
    
    return Promise.reject(error);
  }
);

// ==================== AUTHENTICATION API ====================
export const authAPI = {
  // Đăng nhập
  login: async (credentials) => {
    try {
      const response = await api.post('/api/login', credentials);
      logger.info('Login successful');
      return response.data;
    } catch (error) {
      logger.error('Login failed:', error.response?.data || error.message);
      throw error;
    }
  },

  // Đăng xuất
  logout: async () => {
    try {
      await api.post('/api/logout');
      localStorage.removeItem('authToken');
      localStorage.removeItem('user');
      logger.info('Logout successful');
    } catch (error) {
      logger.error('Logout error:', error.response?.data || error.message);
      // Vẫn xóa token local ngay cả khi API fail
      localStorage.removeItem('authToken');
      localStorage.removeItem('user');
    }
  },

  // Kiểm tra session
  checkSession: async () => {
    try {
      const response = await api.get('/api/check-session');
      return response.data;
    } catch (error) {
      logger.error('Session check failed:', error.response?.data || error.message);
      throw error;
    }
  },
};

// ==================== USER MANAGEMENT API ====================
export const userAPI = {
  // Lấy danh sách người dùng
  getUsers: async (params = {}) => {
    try {
      const response = await api.get('/api/users', { params });
      logger.info('Users fetched successfully');
      return response.data;
    } catch (error) {
      logger.error('Failed to fetch users:', error.response?.data || error.message);
      throw error;
    }
  },

  // Tạo người dùng mới
  createUser: async (userData) => {
    try {
      const response = await api.post('/api/users', userData);
      logger.info('User created successfully');
      return response.data;
    } catch (error) {
      logger.error('Failed to create user:', error.response?.data || error.message);
      throw error;
    }
  },

  // Lấy thông tin người dùng
  getUser: async (userId) => {
    try {
      const response = await api.get(`/api/users/${userId}`);
      return response.data;
    } catch (error) {
      logger.error('Failed to fetch user:', error.response?.data || error.message);
      throw error;
    }
  },

  // Cập nhật người dùng
  updateUser: async (userId, userData) => {
    try {
      const response = await api.put(`/api/users/${userId}`, userData);
      logger.info('User updated successfully');
      return response.data;
    } catch (error) {
      logger.error('Failed to update user:', error.response?.data || error.message);
      throw error;
    }
  },

  // Xóa người dùng
  deleteUser: async (userId) => {
    try {
      const response = await api.delete(`/api/users/${userId}`);
      logger.info('User deleted successfully');
      return response.data;
    } catch (error) {
      logger.error('Failed to delete user:', error.response?.data || error.message);
      throw error;
    }
  },

  // Reset mật khẩu
  resetPassword: async (userId) => {
    try {
      const response = await api.post(`/api/users/${userId}/reset-password`);
      logger.info('Password reset successfully');
      return response.data;
    } catch (error) {
      logger.error('Failed to reset password:', error.response?.data || error.message);
      throw error;
    }
  },

  // Khóa người dùng
  lockUser: async (userId) => {
    try {
      const response = await api.post(`/api/users/${userId}/lock`);
      logger.info('User locked successfully');
      return response.data;
    } catch (error) {
      logger.error('Failed to lock user:', error.response?.data || error.message);
      throw error;
    }
  },

  // Mở khóa người dùng
  unlockUser: async (userId) => {
    try {
      const response = await api.post(`/api/users/${userId}/unlock`);
      logger.info('User unlocked successfully');
      return response.data;
    } catch (error) {
      logger.error('Failed to unlock user:', error.response?.data || error.message);
      throw error;
    }
  },

  // Gán vai trò cho người dùng
  assignRole: async (userId, roleData) => {
    try {
      const response = await api.post(`/api/users/${userId}/roles`, roleData);
      logger.info('Role assigned successfully');
      return response.data;
    } catch (error) {
      logger.error('Failed to assign role:', error.response?.data || error.message);
      throw error;
    }
  },

  // Xóa vai trò khỏi người dùng
  removeRole: async (userId, roleId) => {
    try {
      const response = await api.delete(`/api/users/${userId}/roles/${roleId}`);
      logger.info('Role removed successfully');
      return response.data;
    } catch (error) {
      logger.error('Failed to remove role:', error.response?.data || error.message);
      throw error;
    }
  },

  // Lấy thống kê dashboard
  getDashboardStats: async () => {
    try {
      const response = await api.get('/api/dashboard/user-stats');
      return response.data;
    } catch (error) {
      logger.error('Failed to fetch dashboard stats:', error.response?.data || error.message);
      throw error;
    }
  },
};

// ==================== ROLE MANAGEMENT API ====================
export const roleAPI = {
  // Lấy danh sách vai trò
  getRoles: async (params = {}) => {
    try {
      const response = await api.get('/api/roles', { params });
      logger.info('Roles fetched successfully');
      return response.data;
    } catch (error) {
      logger.error('Failed to fetch roles:', error.response?.data || error.message);
      throw error;
    }
  },

  // Tạo vai trò mới
  createRole: async (roleData) => {
    try {
      const response = await api.post('/api/roles', roleData);
      logger.info('Role created successfully');
      return response.data;
    } catch (error) {
      logger.error('Failed to create role:', error.response?.data || error.message);
      throw error;
    }
  },

  // Lấy thông tin vai trò
  getRole: async (roleId) => {
    try {
      const response = await api.get(`/api/roles/${roleId}`);
      return response.data;
    } catch (error) {
      logger.error('Failed to fetch role:', error.response?.data || error.message);
      throw error;
    }
  },

  // Cập nhật vai trò
  updateRole: async (roleId, roleData) => {
    try {
      const response = await api.put(`/api/roles/${roleId}`, roleData);
      logger.info('Role updated successfully');
      return response.data;
    } catch (error) {
      logger.error('Failed to update role:', error.response?.data || error.message);
      throw error;
    }
  },

  // Xóa vai trò
  deleteRole: async (roleId) => {
    try {
      const response = await api.delete(`/api/roles/${roleId}`);
      logger.info('Role deleted successfully');
      return response.data;
    } catch (error) {
      logger.error('Failed to delete role:', error.response?.data || error.message);
      throw error;
    }
  },

  // Nhân bản vai trò
  cloneRole: async (roleId, cloneData) => {
    try {
      const response = await api.post(`/api/roles/${roleId}/clone`, cloneData);
      logger.info('Role cloned successfully');
      return response.data;
    } catch (error) {
      logger.error('Failed to clone role:', error.response?.data || error.message);
      throw error;
    }
  },

  // Lấy quyền của vai trò
  getRolePermissions: async (roleId) => {
    try {
      const response = await api.get(`/api/roles/${roleId}/permissions`);
      return response.data;
    } catch (error) {
      logger.error('Failed to fetch role permissions:', error.response?.data || error.message);
      throw error;
    }
  },

  // Gán quyền cho vai trò
  assignPermissionToRole: async (roleId, permissionData) => {
    try {
      const response = await api.post(`/api/roles/${roleId}/permissions`, permissionData);
      logger.info('Permission assigned to role successfully');
      return response.data;
    } catch (error) {
      logger.error('Failed to assign permission to role:', error.response?.data || error.message);
      throw error;
    }
  },

  // Xóa quyền khỏi vai trò
  removePermissionFromRole: async (roleId, permissionId) => {
    try {
      const response = await api.delete(`/api/roles/${roleId}/permissions/${permissionId}`);
      logger.info('Permission removed from role successfully');
      return response.data;
    } catch (error) {
      logger.error('Failed to remove permission from role:', error.response?.data || error.message);
      throw error;
    }
  },

  // Lấy thống kê dashboard
  getDashboardStats: async () => {
    try {
      const response = await api.get('/api/dashboard/role-stats');
      return response.data;
    } catch (error) {
      logger.error('Failed to fetch role dashboard stats:', error.response?.data || error.message);
      throw error;
    }
  },
};

// ==================== PERMISSION MANAGEMENT API ====================
export const permissionAPI = {
  // Lấy danh sách quyền
  getPermissions: async (params = {}) => {
    try {
      const response = await api.get('/api/permissions', { params });
      logger.info('Permissions fetched successfully');
      return response.data;
    } catch (error) {
      logger.error('Failed to fetch permissions:', error.response?.data || error.message);
      throw error;
    }
  },

  // Tạo quyền mới
  createPermission: async (permissionData) => {
    try {
      const response = await api.post('/api/permissions', permissionData);
      logger.info('Permission created successfully');
      return response.data;
    } catch (error) {
      logger.error('Failed to create permission:', error.response?.data || error.message);
      throw error;
    }
  },

  // Lấy thông tin quyền
  getPermission: async (permissionId) => {
    try {
      const response = await api.get(`/api/permissions/${permissionId}`);
      return response.data;
    } catch (error) {
      logger.error('Failed to fetch permission:', error.response?.data || error.message);
      throw error;
    }
  },

  // Cập nhật quyền
  updatePermission: async (permissionId, permissionData) => {
    try {
      const response = await api.put(`/api/permissions/${permissionId}`, permissionData);
      logger.info('Permission updated successfully');
      return response.data;
    } catch (error) {
      logger.error('Failed to update permission:', error.response?.data || error.message);
      throw error;
    }
  },

  // Xóa quyền
  deletePermission: async (permissionId) => {
    try {
      const response = await api.delete(`/api/permissions/${permissionId}`);
      logger.info('Permission deleted successfully');
      return response.data;
    } catch (error) {
      logger.error('Failed to delete permission:', error.response?.data || error.message);
      throw error;
    }
  },

  // Lấy danh sách module có sẵn
  getAvailableModules: async () => {
    try {
      const response = await api.get('/api/permissions/modules');
      return response.data;
    } catch (error) {
      logger.error('Failed to fetch available modules:', error.response?.data || error.message);
      throw error;
    }
  },
};

// ==================== UTILITY FUNCTIONS ====================
export const apiUtils = {
  // Xử lý lỗi API
  handleApiError: (error) => {
    if (error.response?.data?.detail) {
      return error.response.data.detail;
    } else if (error.response?.data?.message) {
      return error.response.data.message;
    } else if (error.message) {
      return error.message;
    } else {
      return 'Đã xảy ra lỗi không xác định';
    }
  },

  // Kiểm tra quyền
  hasPermission: (userPermissions, module, action, resource) => {
    if (!userPermissions || !Array.isArray(userPermissions)) {
      return false;
    }
    
    return userPermissions.some(permission => 
      permission.module === module && 
      permission.action === action && 
      permission.resource === resource
    );
  },

  // Lọc menu theo quyền
  filterMenuByPermissions: (menuItems, userPermissions) => {
    if (!userPermissions || !Array.isArray(userPermissions)) {
      return [];
    }

    return menuItems.filter(item => {
      // Kiểm tra quyền của menu item
      if (item.permission) {
        const { module, action, resource } = item.permission;
        return apiUtils.hasPermission(userPermissions, module, action, resource);
      }
      
      // Nếu có submenu, kiểm tra quyền của submenu
      if (item.children && item.children.length > 0) {
        const filteredChildren = apiUtils.filterMenuByPermissions(item.children, userPermissions);
        return filteredChildren.length > 0;
      }
      
      // Menu không có quyền yêu cầu
      return true;
    });
  },
};

export default {
  auth: authAPI,
  user: userAPI,
  role: roleAPI,
  permission: permissionAPI,
  utils: apiUtils,
}; 