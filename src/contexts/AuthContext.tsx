import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { auth, googleAuthProvider } from '../lib/firebase';
import {
  ADMIN_EMAIL,
  createNotification,
  deductUserCredits,
  listUserNotifications,
  markNotificationRead,
  syncOrCreateUserAccount,
  writeAuditLog,
} from '../lib/firestoreStore';
import type { NotificationDoc, UserAccount } from '../types/storyverse';

interface AuthContextValue {
  firebaseUser: User | null;
  account: UserAccount | null;
  loading: boolean;
  isAdmin: boolean;
  theme: 'dark' | 'light';
  notifications: NotificationDoc[];
  authError: string | null;
  toggleTheme: () => void;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  refreshAccount: () => Promise<void>;
  spendCredits: (amount: number, reason: string, jobType: string, projectId?: string) => Promise<boolean>;
  notify: (type: NotificationDoc['type'], title: string, message: string) => Promise<void>;
  markAlertRead: (id: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [account, setAccount] = useState<UserAccount | null>(null);
  const [loading, setLoading] = useState(true);
  const [notifications, setNotifications] = useState<NotificationDoc[]>([]);
  const [authError, setAuthError] = useState<string | null>(null);
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    try {
      return localStorage.getItem('storyverse_theme') === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('storyverse_theme', theme);
    } catch {
      // ignore storage failure
    }
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const refreshAccount = useCallback(async () => {
    if (!auth.currentUser) {
      setAccount(null);
      setNotifications([]);
      return;
    }
    const acc = await syncOrCreateUserAccount(auth.currentUser);
    setAccount(acc);
    const notifs = await listUserNotifications(auth.currentUser.uid).catch(() => []);
    setNotifications(notifs);
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        try {
          const acc = await syncOrCreateUserAccount(user);
          setAccount(acc);
          const notifs = await listUserNotifications(user.uid).catch(() => []);
          setNotifications(notifs);
        } catch (err) {
          console.error('Failed syncing user profile:', err);
        }
      } else {
        setAccount(null);
        setNotifications([]);
      }
      setLoading(false);
    });
    return () => unsub();
  }, []);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      const result = await signInWithPopup(auth, googleAuthProvider);
      if (result.user) {
        const acc = await syncOrCreateUserAccount(result.user);
        setAccount(acc);
        await writeAuditLog({
          actorId: result.user.uid,
          actorEmail: result.user.email || undefined,
          action: 'USER_SIGN_IN',
          targetType: 'user',
          targetId: result.user.uid,
          details: 'Google OAuth sign-in verified.',
        }).catch(() => {});
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in could not be completed.';
      setAuthError(msg);
      throw err;
    }
  }, []);

  const signOutUser = useCallback(async () => {
    await signOut(auth);
    setAccount(null);
    setNotifications([]);
  }, []);

  const spendCredits = useCallback(
    async (amount: number, reason: string, jobType: string, projectId?: string) => {
      if (!firebaseUser || !account) return false;
      if (account.suspended) return false;
      if (account.credits < amount) return false;
      const next = await deductUserCredits(
        firebaseUser.uid,
        account.credits,
        amount,
        reason,
        jobType,
        projectId
      );
      setAccount((prev) => (prev ? { ...prev, credits: next } : prev));
      return true;
    },
    [firebaseUser, account]
  );

  const notify = useCallback(
    async (type: NotificationDoc['type'], title: string, message: string) => {
      if (!firebaseUser) return;
      await createNotification(firebaseUser.uid, type, title, message);
      const next = await listUserNotifications(firebaseUser.uid).catch(() => []);
      setNotifications(next);
    },
    [firebaseUser]
  );

  const markAlertRead = useCallback(async (id: string) => {
    await markNotificationRead(id);
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  }, []);

  const isAdmin = Boolean(
    firebaseUser?.emailVerified &&
      (firebaseUser.email === ADMIN_EMAIL || account?.role === 'administrator')
  );

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        account,
        loading,
        isAdmin,
        theme,
        notifications,
        authError,
        toggleTheme,
        signInWithGoogle,
        signOutUser,
        refreshAccount,
        spendCredits,
        notify,
        markAlertRead,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
