import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import React, {useEffect, useMemo, useRef, useState} from 'react';
import {AppState, View, ActivityIndicator, StyleSheet, Text} from 'react-native';
import {
  NavigationContainer,
  DarkTheme,
  DefaultTheme,
} from '@react-navigation/native';
import axios from 'axios';
import {useAuthStore} from '@/stores/authStore';
import {loginWithFirebaseToken} from '@/api/auth.api';
import {getProfile} from '@/api/student.api';
import {getStoredSession} from '@/auth/tokenStorage';
import {
  getCurrentFirebaseUser,
  getCurrentIdToken,
  onFirebaseAuthStateChanged,
  restoreGoogleSessionQuietly,
} from '@/auth/firebaseAuth';
import {useThemeColors, useThemeStore} from '@/stores/themeStore';
import {AppIcon} from '@/components/common/AppIcon';
import {AlpineHorizonArt} from '@/components/common/AlpineHorizonArt';
import {QK} from '@/constants/queryKeys';
import {FONTS} from '@/constants/typography';
import {getIstDateString} from '@/utils/dateUtils';
import {AuthStack} from './AuthStack';
import {AppTabs} from './AppTabs';

function AccountQueryProvider({
  studentId,
  children,
}: React.PropsWithChildren<{studentId: string | null}>) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            retry: 1,
            refetchOnWindowFocus: false,
          },
          mutations: {
            retry: 0,
          },
        },
      }),
  );

  const lastIstDayRef = useRef(getIstDateString());

  useEffect(() => {
    if (!studentId) return;
    const sub = AppState.addEventListener('change', nextState => {
      if (nextState !== 'active') return;
      const currentIstDay = getIstDateString();
      if (currentIstDay === lastIstDayRef.current) return;
      lastIstDayRef.current = currentIstDay;
      // Record new IST day login visit and refresh day-sensitive queries on midnight rollover
      getProfile()
        .then(freshProfile => {
          useAuthStore.getState().updateStudent(freshProfile);
          queryClient.setQueryData(QK.PROFILE, freshProfile);
        })
        .catch(() => {});
      queryClient.invalidateQueries({queryKey: QK.TIMETABLE_ACTIVE});
      queryClient.invalidateQueries({queryKey: QK.EXAMS_UPCOMING});
      queryClient.invalidateQueries({queryKey: QK.NOTIFICATIONS});
      queryClient.invalidateQueries({queryKey: QK.MOTIVATION});
    });
    return () => sub.remove();
  }, [studentId, queryClient]);

  return (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}

/**
 * Root navigator — restores cached session immediately on reopen so closing
 * and reopening the app never forces a redundant login screen, then silently
 * syncs a fresh Firebase ID token + backend JWT in the background.
 */
export function RootNavigator() {
  const {
    student,
    isAuthenticated,
    isHydrating,
    hydrateFromStorage,
    setSession,
    logout,
    setHydrating,
  } = useAuthStore();
  const hydrateTheme = useThemeStore(s => s.hydrateTheme);
  const colors = useThemeColors();
  const storageCheckedRef = useRef(false);

  useEffect(() => {
    let active = true;
    (async () => {
      await Promise.all([hydrateTheme(), hydrateFromStorage()]);
      storageCheckedRef.current = true;
      if (active) {
        const cached = await getStoredSession();
        if (cached) {
          setHydrating(false);
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [hydrateTheme, hydrateFromStorage, setHydrating]);

  useEffect(() => {
    let generation = 0;
    let initialEvent = true;

    const unsubscribe = onFirebaseAuthStateChanged(async firebaseUser => {
      const event = ++generation;
      const restore = initialEvent;
      initialEvent = false;

      try {
        // Wait briefly for initial EncryptedStorage read before acting on null Firebase events
        if (!storageCheckedRef.current) {
          await hydrateFromStorage();
          storageCheckedRef.current = true;
        }
        const cachedSession = await getStoredSession();

        if (!firebaseUser) {
          if (cachedSession) {
            // Do not kick the user out just because Firebase is null during cold launch;
            // attempt silent Google credential re-hydration first.
            const silentToken = await restoreGoogleSessionQuietly();
            if (silentToken && generation === event) {
              try {
                const refreshed = await loginWithFirebaseToken(silentToken);
                if (generation === event) {
                  await setSession(refreshed);
                }
              } catch {
                // Keep cached session active if network/Render is warming up
              }
            }
            return;
          }
          await logout();
          return;
        }

        // Skip redundant exchange if Login/Register screen already set an active session
        if (!restore && useAuthStore.getState().isAuthenticated) {
          return;
        }

        // Always prefer forceRefresh=true on app resume so stale >1h cached Firebase
        // tokens never trigger false 401 logouts on Render.
        let token = await getCurrentIdToken(true);
        if (!token) {
          token = await getCurrentIdToken(false);
        }
        if (!token || generation !== event) return;

        const session = await loginWithFirebaseToken(token);
        if (
          generation === event &&
          getCurrentFirebaseUser()?.uid === firebaseUser.uid
        ) {
          await setSession(session);
        }
      } catch (error) {
        // Keep cached session during network blips / Render cold starts.
        // Only invalidate if backend explicitly rejects a freshly forced Firebase token.
        if (
          generation === event &&
          axios.isAxiosError(error) &&
          [401, 403].includes(error.response?.status ?? 0)
        ) {
          await logout();
        }
      } finally {
        if (generation === event) {
          setHydrating(false);
        }
      }
    });

    return () => {
      generation++;
      unsubscribe();
    };
  }, [hydrateFromStorage, setSession, logout, setHydrating]);

  const navTheme = useMemo(() => {
    const base = colors.mode === 'dark' ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: {
        ...base.colors,
        primary: colors.PRIMARY,
        background: colors.BG_DEEP,
        card: colors.BG_SURFACE,
        text: colors.TEXT_PRIMARY,
        border: colors.BG_BORDER,
      },
    };
  }, [colors]);

  if (isHydrating) {
    return (
      <View style={[styles.loader, {backgroundColor: colors.BG_DEEP}]}>
        <AlpineHorizonArt height={260} variant="auth" style={styles.loaderArt} />
        <View
          style={[
            styles.loaderBadge,
            {
              backgroundColor: colors.PRIMARY + '1C',
              borderColor: colors.PRIMARY + '55',
            },
          ]}>
          <AppIcon name="book-open" size={30} color={colors.PRIMARY} />
        </View>
        <Text style={[styles.loaderBrand, {color: colors.TEXT_PRIMARY}]}>
          AI Study{' '}
          <Text style={[styles.loaderBrandItalic, {color: colors.PRIMARY}]}>
            Planner
          </Text>
        </Text>
        <ActivityIndicator
          size="small"
          color={colors.PRIMARY}
          style={styles.loaderSpinner}
        />
      </View>
    );
  }

  return (
    <NavigationContainer theme={navTheme}>
      <AccountQueryProvider
        key={student?.id ?? 'signed-out'}
        studentId={student?.id ?? null}>
        {isAuthenticated ? <AppTabs /> : <AuthStack />}
      </AccountQueryProvider>
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  loader: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  loaderArt: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
  loaderBadge: {
    width: 68,
    height: 68,
    borderRadius: 22,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  loaderBrand: {
    fontFamily: FONTS.BOLD,
    fontSize: 24,
    letterSpacing: -0.5,
  },
  loaderBrandItalic: {
    fontFamily: FONTS.SERIF_ITALIC,
    fontSize: 27,
  },
  loaderSpinner: {
    marginTop: 8,
  },
});
