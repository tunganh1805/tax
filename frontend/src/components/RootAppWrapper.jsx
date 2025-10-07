import React, { Suspense, useEffect } from 'react';
import { useLocation, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import SessionExpiredPopup from './SessionExpiredPopup';
import RootLayout from '../layout/RootLayout'; // Import RootLayout

const Login = React.lazy(() => import('../pages/Login'));
const Register = React.lazy(() => import('../pages/Register'));

export default function RootAppWrapper() {
  const location = useLocation();
  const { isLoggedIn, showSessionExpiredPopup, setShowSessionExpiredPopup } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    // On initial load/refresh, if not logged in and not on login/register page, show popup
    if (!isLoggedIn && location.pathname !== '/login' && location.pathname !== '/register') {
      setShowSessionExpiredPopup(true);
      // navigate('/login'); // We don't navigate directly here, the popup will handle it
    }
  }, [isLoggedIn, location.pathname, setShowSessionExpiredPopup, navigate]);

  // Special handling for login/register pages outside of the protected RootLayout
  if (location.pathname === '/login') {
    return (
      <Suspense fallback={<div>Đang tải trang đăng nhập...</div>}>
        <Login />
        {showSessionExpiredPopup && <SessionExpiredPopup />} 
      </Suspense>
    );
  }
  if (location.pathname === '/register') {
    return (
      <Suspense fallback={<div>Đang tải trang đăng ký...</div>}>
        <Register />
        {showSessionExpiredPopup && <SessionExpiredPopup />} 
      </Suspense>
    );
  }

  // For all other routes, render RootLayout (which will handle ProtectedRoute etc.)
  // and the SessionExpiredPopup if needed.
  return (
    <>
      <RootLayout />
      {showSessionExpiredPopup && <SessionExpiredPopup />}
    </>
  );
} 