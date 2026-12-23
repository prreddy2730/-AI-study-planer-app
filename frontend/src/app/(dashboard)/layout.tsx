'use client';

import React, { useEffect } from 'react';
import { ViewTransition } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { MobileNav } from '@/components/layout/WorkspaceNav';
import { Sidebar } from '@/components/layout/Sidebar';
import { Topbar } from '@/components/layout/Topbar';
import { useFirebaseAuth } from '@/components/providers/AuthProvider';
import { useQueryClient } from '@tanstack/react-query';
import { authApi } from '@/api/auth.api';
import { useAuthStore } from '@/stores/authStore';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { firebaseUser, loading } = useFirebaseAuth();
  const user = useAuthStore((s) => s.user);
  const router = useRouter();
  const pathname = usePathname();
  const isChatRoute = pathname?.startsWith('/chat');

  useEffect(() => {
    if (!loading && !firebaseUser && !user) {
      const target = pathname && pathname !== '/login' ? `?from=${encodeURIComponent(pathname)}` : '';
      router.replace(`/login${target}`);
    }
  }, [loading, firebaseUser, user, router, pathname]);

  // A session can cross midnight in a room or the tutor without visiting Dashboard.
  const queryClient = useQueryClient();
  const account = user?.id;
  useEffect(() => {
    if (!account) return;
    const date = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' });
    let lastVisit = date.format(new Date());
    let pending = false;
    let disposed = false;
    const check = async () => {
      const day = date.format(new Date());
      if (document.hidden || pending || lastVisit === day || !navigator.onLine) return;
      pending = true;
      try {
        const profile = await authApi.getMe();
        if (!disposed && profile.id === account && useAuthStore.getState().user?.id === account) {
          queryClient.setQueryData(['studentProfile'], profile);
          useAuthStore.getState().setUser(profile);
          lastVisit = day;
        }
      } catch {
        // Retry on the next visible tick instead of losing a day during a disconnect.
      } finally {
        pending = false;
      }
    };
    const timer = setInterval(check, 30000);
    document.addEventListener('visibilitychange', check);
    window.addEventListener('focus', check);
    window.addEventListener('online', check);
    return () => {
      disposed = true;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', check);
      window.removeEventListener('focus', check);
      window.removeEventListener('online', check);
    };
  }, [account, queryClient]);

  if (loading && !user) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          <p className="text-sm text-muted-foreground">Loading workspace...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-dvh bg-background overflow-hidden">
      {/* Lets keyboard users reach the page without tabbing the whole nav */}
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      {/* Sidebar for Desktop & Mobile Overlay */}
      <Sidebar />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <Topbar />

        {/* Scrollable Page Content */}
        <main
          id="main-content"
          tabIndex={-1}
          className={
            isChatRoute
              ? "flex-1 flex flex-col min-h-0 overflow-hidden p-0"
              : "flex-1 overflow-y-auto px-4 py-5 sm:px-6 lg:px-8 lg:pt-6 lg:pb-12"
          }
        >
          {/*
            Only the page body animates between routes — the sidebar and topbar
            are anchored in globals.css so navigation never reads as a reload.
            The browser drives it via the View Transitions API; nothing here
            runs JS per frame.
          */}
          <ViewTransition default="page-body">
            <div className={isChatRoute ? "flex-1 flex flex-col min-h-0 h-full w-full" : "mx-auto max-w-7xl"}>
              {children}
            </div>
          </ViewTransition>
        </main>
        <MobileNav/>
      </div>
    </div>
  );
}
