import React from 'react';
import { useAuth } from '../context/AuthContext'; // Đảm bảo đường dẫn đúng
import { Navigate, useNavigate } from 'react-router-dom';

const ProtectedRoute = ({ children }) => {
  const { isLoggedIn } = useAuth();
  console.log("isLoggedIn", isLoggedIn); // Kiểm tra giá trị isLoggedIn trong ProtectedRoute
  const navigate = useNavigate();

  if (!isLoggedIn) {
    // Chuyển hướng về trang đăng nhập người dùng (route gốc)
    navigate('/login');
    return null; // Không hiển thị gì trong khi chuyển hướng
  }
  return children;
};

export default ProtectedRoute;