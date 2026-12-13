import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  AuthUser,
  login as apiLogin,
  register as apiRegister,
  googleLogin as apiGoogleLogin,
  updateProfile as apiUpdateProfile,
  fetchMe,
  clearToken,
  getToken,
} from '../services/authService';

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, firstName: string, lastName: string, password: string) => Promise<void>;
  googleLogin: (credential: string) => Promise<void>;
  updateUser: (email: string, firstName: string, lastName: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  loading: true,
  login: async () => {},
  register: async () => {},
  googleLogin: async () => {},
  updateUser: async () => {},
  logout: () => {},
});

export const useAuth = () => useContext(AuthContext);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const expired = () => { setUser(null); };
    window.addEventListener('auth-expired', expired);
    return () => window.removeEventListener('auth-expired', expired);
  }, []);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setLoading(false);
      return;
    }

    fetchMe()
      .then((u) => {
        if (u) {
          setUser(u);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const result = await apiLogin(email, password);
    setUser(result.user);
    window.location.replace('/portfolio');
  }, []);

  const register = useCallback(
    async (email: string, firstName: string, lastName: string, password: string) => {
      const result = await apiRegister(email, firstName, lastName, password);
      setUser(result.user);
      window.location.replace('/portfolio');
    },
    []
  );

  const googleLogin = useCallback(async (credential: string) => {
    const result = await apiGoogleLogin(credential);
    setUser(result.user);
    window.location.replace('/portfolio');
  }, []);

  const updateUser = useCallback(async (email: string, firstName: string, lastName: string) => {
    const result = await apiUpdateProfile(email, firstName, lastName);
    setUser(result.user);
  }, []);

  const logout = useCallback(() => {
    clearToken();
    setUser(null);
    window.location.replace('/login');
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, login, register, googleLogin, updateUser, logout }}>
      {children}
    </AuthContext.Provider>
  );
};
