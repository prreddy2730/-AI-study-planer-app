import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface UIState {
  isSidebarOpen: boolean;
  isSidebarCollapsed: boolean;
  sidebarWidth: number;
  isMounted: boolean;
  toggleSidebar: () => void;
  setSidebarOpen: (isOpen: boolean) => void;
  toggleSidebarCollapsed: () => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  setSidebarWidth: (width: number) => void;
  setMounted: () => void;
}

export const useUIStore = create<UIState>()(
  persist(
    (set) => ({
      isSidebarOpen: false,
      isSidebarCollapsed: false,
      sidebarWidth: 240,
      isMounted: false,
      toggleSidebar: () => set((state) => ({ isSidebarOpen: !state.isSidebarOpen })),
      setSidebarOpen: (isOpen) => set({ isSidebarOpen: isOpen }),
      toggleSidebarCollapsed: () =>
        set((state) => {
          const next = !state.isSidebarCollapsed;
          if (typeof window !== 'undefined') {
            try {
              localStorage.setItem('study-planner-sidebar-collapsed', String(next));
            } catch {
              // ignore
            }
          }
          return { isSidebarCollapsed: next };
        }),
      setSidebarCollapsed: (collapsed) => {
        if (typeof window !== 'undefined') {
          try {
            localStorage.setItem('study-planner-sidebar-collapsed', String(collapsed));
          } catch {
            // ignore
          }
        }
        set({ isSidebarCollapsed: collapsed });
      },
      setSidebarWidth: (width) => {
        const clamped = Math.min(Math.max(width, 200), 340);
        if (typeof window !== 'undefined') {
          try {
            localStorage.setItem('study-planner-sidebar-width', String(clamped));
          } catch {
            // ignore
          }
        }
        set({ sidebarWidth: clamped });
      },
      setMounted: () => {
        let initialCollapsed = false;
        let initialWidth = 240;
        if (typeof window !== 'undefined') {
          try {
            const savedCollapsed = localStorage.getItem('study-planner-sidebar-collapsed');
            if (savedCollapsed !== null) {
              initialCollapsed = savedCollapsed === 'true';
            }
            const savedWidth = localStorage.getItem('study-planner-sidebar-width');
            if (savedWidth !== null) {
              const parsed = parseInt(savedWidth, 10);
              if (!isNaN(parsed)) {
                initialWidth = Math.min(Math.max(parsed, 200), 340);
              }
            }
          } catch {
            // ignore
          }
        }
        set({
          isMounted: true,
          isSidebarCollapsed: initialCollapsed,
          sidebarWidth: initialWidth,
        });
      },
    }),
    {
      name: 'ui-storage',
    }
  )
);
