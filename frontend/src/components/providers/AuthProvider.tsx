'use client';
/* eslint-disable react-hooks/set-state-in-effect */

import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { auth } from '@/lib/firebase';
import { setUserProfile } from '@/lib/firestore';
import { useAuthStore } from '@/stores/authStore';
import { StudentProfile } from '@/types/api.types';
import { authApi } from '@/api/auth.api';

interface AuthContextValue {
  firebaseUser: User | null;
  loading: boolean;
}

const AuthContext = createContext<AuthContextValue>({
  firebaseUser: null,
  loading: true,
});

export function useFirebaseAuth() {
  return useContext(AuthContext);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const { setUser, clearAuth } = useAuthStore();

  useEffect(() => {
    if (typeof window !== 'undefined' && window.location.hostname === '127.0.0.1') {
      window.location.replace(window.location.href.replace('://127.0.0.1', '://localhost'));
      return;
    }
    document.cookie = '__session=; path=/; max-age=0';
  }, []);

  // ── Main auth state listener ─────────────────────────────────────────────
  useEffect(() => {
    let requestId = 0;

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      const currentRequestId = ++requestId;
      setFirebaseUser(user);

      if (user) {
        void setUserProfile(user.uid, {
          email: user.email,
          displayName: user.displayName,
          photoURL: user.photoURL,
        }).catch((firestoreErr) => {
          console.warn('[AuthProvider] Firestore sync skipped or failed:', firestoreErr);
        });

        const path = typeof window !== 'undefined' ? window.location.pathname : '';
        if (path === '/login') {
          setLoading(false);
          return;
        }

        let profileLoaded = false;
        try {
          const profile = await authApi.getMe();
          if (profile && profile.id) {
            if (currentRequestId !== requestId) return;
            setUser(profile);
            profileLoaded = true;
          }
        } catch {
          try {
            const token = await user.getIdToken();
            const loginRes = await authApi.login(token);
            if (loginRes?.user) {
              if (currentRequestId !== requestId) return;
              setUser(loginRes.user as StudentProfile);
              profileLoaded = true;
            }
          } catch (loginErr) {
            console.warn('[AuthProvider] Backend profile sync failed:', loginErr);
          }
        }

        if (!profileLoaded) {
          const current = useAuthStore.getState().user;
          if (!current || (current.firebaseUid !== user.uid && current.id !== user.uid)) {
            if (currentRequestId !== requestId) return;
            setUser({
              id: user.uid,
              name: user.displayName ?? '',
              fullName: user.displayName ?? '',
              email: user.email ?? '',
              photoUrl: user.photoURL ?? '',
              isPremium: false,
              firebaseUid: user.uid,
              createdAt: new Date().toISOString(),
            } as StudentProfile);
          }
        }
      } else {
        const path = typeof window !== 'undefined' ? window.location.pathname : '';
        const isPublicAuthPage = path === '/' || path === '/login';
        if (!isPublicAuthPage) {
          try {
            const profile = await authApi.getMe();
            if (profile && (profile.id || profile.email)) {
              if (currentRequestId !== requestId) return;
              setUser(profile);
              setLoading(false);
              return;
            }
          } catch {
            // No active session or unauthenticated
          }
        }
        if (currentRequestId !== requestId) return;
        clearAuth();
      }

      setLoading(false);
    });

    return () => unsubscribe();
  }, [setUser, clearAuth]);

  return (
    <AuthContext.Provider value={{ firebaseUser, loading }}>
      {children}
    </AuthContext.Provider>
  );
}
