// src/components/AuthProvider.tsx
'use client';

import {
  createContext,
  useContext,
  useEffect,
  useState,
  ReactNode,
} from 'react';
import {
  ApiClientError,
  clearTokens,
  fetchCurrentUser,
  loginApi,
  registerApi,
  saveTokens,
  User,
} from '@/lib/apiClient';

interface AuthContextValue {
  user: User | null;
  loading: boolean; // initial loading
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (
    email: string,
    password: string,
    currency: string,
  ) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  // On mount, try to load current user if tokens exist
  useEffect(() => {
    let isMounted = true;

    const init = async () => {
      try {
        const me = await fetchCurrentUser();
        if (isMounted) {
          setUser(me);
        }
      } catch {
        clearTokens();
        if (isMounted) {
          setUser(null);
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    init();

    return () => {
      isMounted = false;
    };
  }, []);

  const login = async (email: string, password: string) => {
    try {
      const { access, refresh } = await loginApi(email, password);
      saveTokens(access, refresh);
      const me = await fetchCurrentUser();
      setUser(me);
    } catch (err) {
      if (err instanceof ApiClientError) {
        throw err;
      }
      throw new Error('Unexpected error during login');
    }
  };

  const register = async (
    email: string,
    password: string,
    currency: string,
  ) => {
    try {
      await registerApi({ email, password, currency });
      // After successful registration, log in with same credentials
      await login(email, password);
    } catch (err) {
      if (err instanceof ApiClientError) {
        throw err;
      }
      throw new Error('Unexpected error during registration');
    }
  };

  const logout = () => {
    clearTokens();
    setUser(null);
  };

  const value: AuthContextValue = {
    user,
    loading,
    isAuthenticated: !!user,
    login,
    register,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

// Internal hook; exported via src/hooks/useAuth.ts
export const useAuthContext = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuthContext must be used within AuthProvider');
  }
  return ctx;
};
