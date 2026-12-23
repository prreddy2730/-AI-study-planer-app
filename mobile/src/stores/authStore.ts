import {create} from 'zustand';
import type {StudentResponse} from '@/types/student.types';
import {
  clearSessionData,
  getStoredSession,
  saveSessionData,
  saveStoredStudent,
} from '@/auth/tokenStorage';
import {firebaseSignOut} from '@/auth/firebaseAuth';
import type {AuthResponse} from '@/types/auth.types';

interface AuthState {
  // ── State ─────────────────────────────────────────────────────────────────
  student: StudentResponse | null;
  jwt: string | null;
  isAuthenticated: boolean;
  isHydrating: boolean; // true while restoring session on app start

  // ── Actions ───────────────────────────────────────────────────────────────
  /** Restore cached session synchronously from EncryptedStorage on cold start */
  hydrateFromStorage: () => Promise<{
    token: string;
    student: StudentResponse;
  } | null>;
  /** Called after successful /api/auth/login or session restore */
  setSession: (authResponse: AuthResponse) => Promise<void>;
  /** Update student profile data (e.g. after PUT /api/students/me) */
  updateStudent: (student: StudentResponse) => void;
  /** Full logout — clear JWT, cached profile, Firebase session, reset state */
  logout: () => Promise<void>;
  /** Called on app start while we check secure storage */
  setHydrating: (value: boolean) => void;
}

export const useAuthStore = create<AuthState>(set => ({
  student: null,
  jwt: null,
  isAuthenticated: false,
  isHydrating: true,

  hydrateFromStorage: async () => {
    const cached = await getStoredSession();
    if (cached) {
      set({
        student: cached.student,
        jwt: cached.token,
        isAuthenticated: true,
        isHydrating: false,
      });
      return cached;
    }
    return null;
  },

  setSession: async (authResponse: AuthResponse) => {
    await saveSessionData(authResponse.token, authResponse.student);
    set({
      student: authResponse.student,
      jwt: authResponse.token,
      isAuthenticated: true,
      isHydrating: false,
    });
  },

  updateStudent: (student: StudentResponse) => {
    set(state => {
      if (state.student?.id === student.id) {
        saveStoredStudent(student).catch(() => {});
        return {student};
      }
      return state;
    });
  },

  logout: async () => {
    await clearSessionData();
    await firebaseSignOut();
    set({
      student: null,
      jwt: null,
      isAuthenticated: false,
      isHydrating: false,
    });
  },

  setHydrating: (value: boolean) => {
    set({isHydrating: value});
  },
}));
