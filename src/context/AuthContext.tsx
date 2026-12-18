import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { backend } from "../services/backend";
import { supabase } from "../lib/supabase";
import type { UserProfile } from "../types/models";

interface AuthContextValue {
  user: UserProfile | null;
  loading: boolean;
  isCloudSupabase: boolean;
  refreshUser: () => Promise<void>;
  signIn: (emailOrUsername: string, password: string) => Promise<UserProfile>;
  signUp: (params: {
    email: string;
    password: string;
    username: string;
    displayName: string;
  }) => Promise<UserProfile>;
  signInDemo: (userId?: string) => Promise<UserProfile>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    try {
      const profile = await backend.getCurrentSessionProfile();
      setUser(profile);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshUser();
    if (supabase) {
      const { data: sub } = supabase.auth.onAuthStateChange(() => {
        void refreshUser();
      });
      return () => sub.subscription.unsubscribe();
    }
  }, [refreshUser]);

  const signIn = async (emailOrUsername: string, password: string) => {
    const prof = await backend.signIn(emailOrUsername, password);
    setUser(prof);
    return prof;
  };

  const signUp = async (params: {
    email: string;
    password: string;
    username: string;
    displayName: string;
  }) => {
    const prof = await backend.signUp(params);
    setUser(prof);
    return prof;
  };

  const signInDemo = async (userId?: string) => {
    const prof = await backend.signInDemo(userId);
    setUser(prof);
    return prof;
  };

  const signOut = async () => {
    await backend.signOut();
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isCloudSupabase: backend.isCloudSupabase,
        refreshUser,
        signIn,
        signUp,
        signInDemo,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
