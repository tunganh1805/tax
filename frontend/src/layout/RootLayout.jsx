import React from 'react';
import { useAuth } from '../context/AuthContext';
import MainLayout from './MainLayout';

export default function RootLayout() {
  const { isLoggedIn } = useAuth();

  return isLoggedIn ? <MainLayout /> : null;
} 