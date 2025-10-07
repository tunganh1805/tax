import React, { Suspense } from 'react';
import { AuthProvider } from './context/AuthContext';
import { CompanyProvider } from './context/CompanyContext';
import { SidebarProvider } from './context/SidebarContext';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import { createBrowserRouter, RouterProvider, Navigate } from 'react-router-dom';

import RootAppWrapper from './components/RootAppWrapper';
import ProtectedRoute from './components/ProtectedRoute';
import ErrorBoundary from './components/ErrorBoundary';
import ROUTES from './constants/routes';

const Company = React.lazy(() => import('./pages/Company'));
const RealTaxSearch = React.lazy(() => import('./pages/RealTaxSearch'));
const TaxObligationSearch = React.lazy(() => import('./pages/TaxObligationSearch'));
const TaxPayment = React.lazy(() => import('./pages/TaxPayment'));
const ChangePassword = React.lazy(() => import('./components/ChangePassword'));
const TaxsystemLogin = React.lazy(() => import('./components/TaxsystemLogin'));
const XMLViewer = React.lazy(() => import('./pages/XMLViewer'));

// Permission System Components
const PermissionDashboard = React.lazy(() => import('./components/Dashboard/PermissionDashboard'));
const UserList = React.lazy(() => import('./components/UserManagement/UserList'));
const RoleList = React.lazy(() => import('./components/RoleManagement/RoleList'));
const PermissionList = React.lazy(() => import('./components/PermissionManagement/PermissionList'));

const router = createBrowserRouter([
  {
    path: "/",
    element: <RootAppWrapper />,
    children: [
      {
        path: "login",
        // element is handled by RootAppWrapper
      },
      {
        path: "register",
        // element is handled by RootAppWrapper
      },
      {
        index: true,
        element: <Navigate to="/companies" replace />,
      },
      {
        path: "companies",
        element: <Company />,
      },
      {
        path: ROUTES.DASHBOARD,
        element: <div className="p-8">Tổng quan đang được phát triển...</div>,
      },
      {
        path: ROUTES.TAX_DECLARATION,
        element: <RealTaxSearch />,
      },
      {
        path: ROUTES.TAX_OBLIGATION,
        element: <TaxObligationSearch />,
      },
      {
        path: ROUTES.TAX_PAYMENT,
        element:  <TaxPayment />,
      },
      {
        path: ROUTES.CHANGE_PASSWORD,
        element: <ChangePassword />,
      },
      {
        path: "tax-login",
        element: <TaxsystemLogin />,
      },
      {
        path: "open-xml",
        element: <XMLViewer />,
      },
      
      // Permission System Routes
      {
        path: ROUTES.PERMISSION_DASHBOARD,
        element: <PermissionDashboard />,
      },
      {
        path: ROUTES.USER_MANAGEMENT,
        element: <UserList />,
      },
      {
        path: ROUTES.ROLE_MANAGEMENT,
        element: <RoleList />,
      },
      {
        path: ROUTES.PERMISSION_MANAGEMENT,
        element: <PermissionList />,
      },
    ],
  },
  {
    path: "*",
    element: <Navigate to="/login" replace />,
  },
]);

function App() {
  return (
    <AuthProvider>
      <CompanyProvider>
        <SidebarProvider>
          <RouterProvider router={router} />
          <ToastContainer />
        </SidebarProvider>
      </CompanyProvider>
    </AuthProvider>
  );
}

export default App;