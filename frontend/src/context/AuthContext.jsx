import React, { createContext, useContext, useState, useEffect, useRef } from 'react';

const AuthContext = createContext();

const SESSION_TIMEOUT_MS = 30 * 60 * 1000; // 30 minutes

export function AuthProvider({ children }) {
  const [isLoggedIn, setIsLoggedIn] = useState(false); // Do not persist across refresh
  const [currentCompanyAuth, setCurrentCompanyAuth] = useState(null);
  const [username, setUsername] = useState(null); // Do not persist across refresh
  const [user, setUser] = useState(null); // store current user object (id, role, roles,...)
  const [currentCompanyTaxIdForTaxLogin, setCurrentCompanyTaxIdForTaxLogin] = useState(null);
  const [isTaxLoggedIn, setIsTaxLoggedIn] = useState(false);
  const [showSessionExpiredPopup, setShowSessionExpiredPopup] = useState(false); // New state for popup

  const sessionTimeoutRef = useRef(null);

  const clearSessionState = () => {
    setIsLoggedIn(false);
    setCurrentCompanyAuth(null);
    setUsername(null);
    setUser(null);
    setCurrentCompanyTaxIdForTaxLogin(null);
    setIsTaxLoggedIn(false);
    if (sessionTimeoutRef.current) {
      clearTimeout(sessionTimeoutRef.current);
      sessionTimeoutRef.current = null;
    }
  };

  const handleLogout = () => {
    clearSessionState();
    setShowSessionExpiredPopup(false); // Manual logout, no popup
  };

  const startSessionTimeout = () => {
    if (sessionTimeoutRef.current) {
      clearTimeout(sessionTimeoutRef.current);
    }
    sessionTimeoutRef.current = setTimeout(() => {
      console.log('Session expired due to inactivity, logging out...');
      clearSessionState();
      setShowSessionExpiredPopup(true); // Show popup only on timeout
    }, SESSION_TIMEOUT_MS);
  };

  useEffect(() => {
    if (isLoggedIn) {
      startSessionTimeout();
    } else {
      // If not logged in, ensure any lingering timeout is cleared
      if (sessionTimeoutRef.current) {
        clearTimeout(sessionTimeoutRef.current);
        sessionTimeoutRef.current = null;
      }
    }

    return () => {
      if (sessionTimeoutRef.current) {
        clearTimeout(sessionTimeoutRef.current);
      }
    };
  }, [isLoggedIn]);

  const handleCompanyChange = (companyTaxId) => {
    setCurrentCompanyAuth(companyTaxId);
    setCurrentCompanyTaxIdForTaxLogin(companyTaxId);
    setIsTaxLoggedIn(false);
  };

  const handleLogin = (loggedInUsername, userObj = null, token = null) => {
    setIsLoggedIn(true);
    setUsername(loggedInUsername);
    if (userObj) {
      setUser(userObj);
      try { localStorage.setItem('user', JSON.stringify(userObj)); } catch {}
    }
    if (token) {
      try { localStorage.setItem('authToken', token); } catch {}
    }
    setShowSessionExpiredPopup(false); // Hide popup on successful login
    setCurrentCompanyTaxIdForTaxLogin(null);
    setIsTaxLoggedIn(false);
    startSessionTimeout(); // Start the timer on login
  };

  const handleTaxLoginSuccess = () => {
    setIsTaxLoggedIn(true);
  };

  const handleTaxLogout = () => {
    setIsTaxLoggedIn(false);
  };

  const hideSessionExpiredPopup = () => { // Function to hide popup
    setShowSessionExpiredPopup(false);
  };

  return (
    <AuthContext.Provider value={{
      handleLogout,
      isLoggedIn,
      handleLogin,
      handleCompanyChange,
      currentCompanyAuth,
      username,
      user,
      currentCompanyTaxIdForTaxLogin,
      setCurrentCompanyTaxIdForTaxLogin,
      isTaxLoggedIn,
      handleTaxLoginSuccess,
      handleTaxLogout,
      showSessionExpiredPopup, // Expose new state
      hideSessionExpiredPopup, // Expose new function
      setShowSessionExpiredPopup // Expose setter for App.jsx to trigger on refresh
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
