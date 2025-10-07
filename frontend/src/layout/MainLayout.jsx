import React, { useState } from 'react';
import { CompanyProvider } from '../context/CompanyContext';
import { useAuth } from '../context/AuthContext';
import { useSidebar } from '../context/SidebarContext';
import Sidebar from '../components/Sidebar';
import Header from '../components/Header';
import { Outlet, useNavigation } from 'react-router-dom';

export default function MainLayout() {
  const { sidebarCollapsed, setSidebarCollapsed } = useSidebar();
  const { isLoggedIn } = useAuth();
  const navigation = useNavigation();

  return (
    <CompanyProvider>
      <div className="h-screen flex overflow-hidden">
        <div className="fixed top-0 left-0 h-full z-10">
          <Sidebar 
            onCollapse={(collapsed) => setSidebarCollapsed(collapsed)}
          />
        </div>
        <div className={`flex flex-col flex-1 ${sidebarCollapsed ? 'ml-18' : 'ml-60'} transition-all duration-300`}>
          <div className={`fixed top-0 right-0 ${sidebarCollapsed ? 'left-18' : 'left-60'} z-5 transition-all duration-300`}>
            <Header />
          </div>
          <main className="flex-1 overflow-auto mt-16 bg-gray-100">
            {navigation.state !== 'idle' && (
              <div className="fixed inset-0 bg-black bg-opacity-20 flex items-center justify-center z-50">
                <div className="bg-white p-4 rounded-lg shadow-xl text-center">
                  <p className="text-lg font-semibold text-gray-800">Đang tải trang...</p>
                </div>
              </div>
            )}
            <Outlet />
          </main>
        </div>
      </div>
    </CompanyProvider>
  );
} 