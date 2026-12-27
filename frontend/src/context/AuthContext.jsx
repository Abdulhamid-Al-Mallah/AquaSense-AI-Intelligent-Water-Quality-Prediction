import React, { createContext, useContext, useState, useEffect } from 'react';
import apiClient from '../services/api';

const AuthenticationContext = createContext();

export const AuthProvider = ({ children }) => {
  const [currentUser, setCurrentUser] = useState(null);
  const [authToken, setAuthToken] = useState(localStorage.getItem('aquasense_token') || null);
  const [isInitializing, setIsInitializing] = useState(true);

  // Validate existing stored token and retrieve fresh user profile on startup
  useEffect(() => {
    const checkExistingSession = async () => {
      const storedToken = localStorage.getItem('aquasense_token');
      if (!storedToken) {
        setIsInitializing(false);
        return;
      }

      try {
        const response = await apiClient.get('/auth/me');
        if (response.data && response.data.success) {
          setCurrentUser(response.data.user);
        }
      } catch (sessionError) {
        console.error('Session expired or invalid:', sessionError.message);
        logout();
      } finally {
        setIsInitializing(false);
      }
    };

    checkExistingSession();
  }, []);

  const startSession = ({ token, user }) => {
    setAuthToken(token);
    setCurrentUser(user);
    localStorage.setItem('aquasense_token', token);
    return user;
  };

  // Changing the password with an emailed code also signs the user in
  const resetPassword = async (details) => startSession((await apiClient.post('/auth/reset-password', details)).data);

  const login = async (emailAddress, password) => {
    const response = await apiClient.post('/auth/login', {
      email: emailAddress,
      password: password
    });

    if (response.data && response.data.success) {
      return startSession(response.data);
    }

    throw new Error(response.data?.error || 'Login attempt failed.');
  };

  const register = async (fullName, emailAddress, password) => {
    const response = await apiClient.post('/auth/register', {
      name: fullName,
      email: emailAddress,
      password: password
    });

    if (response.data && response.data.success) {
      return startSession(response.data);
    }

    throw new Error(response.data?.error || 'Registration failed.');
  };

  const logout = () => {
    setAuthToken(null);
    setCurrentUser(null);
    localStorage.removeItem('aquasense_token');
  };

  return (
    <AuthenticationContext.Provider
      value={{
        user: currentUser,
        loading: isInitializing,
        login: login,
        register: register,
        resetPassword: resetPassword,
        logout: logout,
        isAuthenticated: Boolean(authToken)
      }}
    >
      {children}
    </AuthenticationContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthenticationContext);
  if (!context) {
    throw new Error('useAuth must be called inside an AuthProvider component.');
  }
  return context;
};
