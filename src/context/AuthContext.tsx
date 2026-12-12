import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { User } from '../types/campus';
import { api, setInMemoryAuthToken } from '../services/api';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  setTheme: (next: 'light' | 'dark') => void;
  login: (email: string, password: string) => Promise<User>;
  register: (payload: {
    name: string;
    email: string;
    password: string;
    role: 'student' | 'faculty' | 'university_admin';
    phone?: string;
    departmentId?: string;
    degreeProgram?: string;
  }) => Promise<User>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  updateLocalUser: (next: User) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [theme, setThemeState] = useState<'light' | 'dark'>(() => {
    try {
      return localStorage.getItem('campus360_theme') === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  const applyTheme = useCallback((next: 'light' | 'dark') => {
    setThemeState(next);
    document.documentElement.classList.toggle('dark', next === 'dark');
    try {
      localStorage.setItem('campus360_theme', next);
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  const refreshUser = useCallback(async () => {
    try {
      const res = await api.get<{ user: User }>('/auth/me');
      setUser(res.data.user);
      if (res.data.user.themePreference) {
        applyTheme(res.data.user.themePreference);
      }
    } catch {
      setUser(null);
      setInMemoryAuthToken(null);
    } finally {
      setLoading(false);
    }
  }, [applyTheme]);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const login = async (email: string, password: string): Promise<User> => {
    const res = await api.post<{ token: string; user: User }>('/auth/login', { email, password });
    setInMemoryAuthToken(res.data.token);
    setUser(res.data.user);
    if (res.data.user.themePreference) {
      applyTheme(res.data.user.themePreference);
    }
    return res.data.user;
  };

  const register = async (payload: {
    name: string;
    email: string;
    password: string;
    role: 'student' | 'faculty' | 'university_admin';
    phone?: string;
    departmentId?: string;
    degreeProgram?: string;
  }): Promise<User> => {
    const res = await api.post<{ token: string; user: User }>('/auth/register', payload);
    setInMemoryAuthToken(res.data.token);
    setUser(res.data.user);
    return res.data.user;
  };

  const logout = async (): Promise<void> => {
    try {
      await api.post('/auth/logout');
    } finally {
      setInMemoryAuthToken(null);
      setUser(null);
    }
  };

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    if (user) {
      api.put('/auth/profile', { themePreference: next }).catch(() => {});
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        theme,
        toggleTheme,
        setTheme: applyTheme,
        login,
        register,
        logout,
        refreshUser,
        updateLocalUser: setUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
