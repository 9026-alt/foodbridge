import { createContext, useCallback, useEffect, useState } from 'react';
import { authService } from '../services/authService';
import { getStoredToken, setStoredToken } from '../services/api';

export const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    try {
      const currentUser = await authService.me();
      setUser(currentUser);
      return currentUser;
    } catch {
      setUser(null);
      setStoredToken(null);
      return null;
    }
  }, []);

  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      // Also allow cookie-based session recovery if present
      authService
        .me()
        .then((currentUser) => setUser(currentUser))
        .catch(() => setUser(null))
        .finally(() => setLoading(false));
      return;
    }
    refreshUser().finally(() => setLoading(false));
  }, [refreshUser]);

  const login = useCallback(async (credentials) => {
    const { user: loggedInUser, token } = await authService.login(credentials);
    setStoredToken(token);
    setUser(loggedInUser);
    return loggedInUser;
  }, []);

  const register = useCallback(async (payload) => {
    const { user: createdUser, token } = await authService.register(payload);
    setStoredToken(token);
    setUser(createdUser);
    return createdUser;
  }, []);

  const logout = useCallback(async () => {
    try {
      await authService.logout();
    } catch {
      // Clear local session even if server call fails
    } finally {
      setStoredToken(null);
      setUser(null);
    }
  }, []);

  const updateUser = useCallback((nextUser) => {
    setUser(nextUser);
  }, []);

  const value = {
    user,
    loading,
    isAuthenticated: Boolean(user),
    isVerified: user?.verificationStatus === 'VERIFIED' || user?.role === 'ADMIN',
    login,
    register,
    logout,
    refreshUser,
    updateUser,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
