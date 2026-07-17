import { useState, useEffect, useCallback } from 'react';
import { User } from '../types';
import {
  onAuthChange,
  signInWithEmail,
  signInWithGoogle,
  createAccount,
  signOut,
} from '../services/authService';
import { updateUserProfile } from '../services/firestoreService';

export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthChange((user) => {
      setUser(user);
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    setError(null);
    setLoading(true);
    try {
      const user = await signInWithEmail(email, password);
      await updateUserProfile(user.uid, user.displayName, user.email);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  const register = useCallback(async (email: string, password: string) => {
    setError(null);
    setLoading(true);
    try {
      const user = await createAccount(email, password);
      await updateUserProfile(user.uid, user.displayName, user.email);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  const loginWithGoogle = useCallback(async () => {
    setError(null);
    setLoading(true);
    try {
      const user = await signInWithGoogle();
      await updateUserProfile(user.uid, user.displayName, user.email);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  const logout = useCallback(async () => {
    await signOut();
  }, []);

  return { user, loading, error, login, register, loginWithGoogle, logout };
}
