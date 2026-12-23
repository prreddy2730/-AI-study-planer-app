import {useCallback, useEffect, useState} from 'react';
import {useQuery} from '@tanstack/react-query';
import EncryptedStorage from 'react-native-encrypted-storage';
import {getNotifications, type NotificationItem} from '@/api/notifications.api';
import {QK} from '@/constants/queryKeys';
import {useAuthStore} from '@/stores/authStore';

function getReadStorageKey(studentId?: string | null): string {
  return `read_notifications_${studentId || 'anon'}`;
}

export function useNotifications() {
  const studentId = useAuthStore(s => s.student?.id);
  return useQuery<NotificationItem[]>({
    queryKey: QK.NOTIFICATIONS,
    queryFn: getNotifications,
    enabled: Boolean(studentId),
    staleTime: 2 * 60 * 1000,
    retry: 1,
  });
}

/**
 * Persists notification read state per signed-in student locally on device
 * because GET /api/notifications dynamically computes personalized alerts.
 */
export function useNotificationReadState() {
  const studentId = useAuthStore(s => s.student?.id);
  const [readIds, setReadIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    let active = true;
    EncryptedStorage.getItem(getReadStorageKey(studentId))
      .then(raw => {
        if (!active || !raw) {
          if (active) setReadIds({});
          return;
        }
        try {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === 'object') {
            setReadIds(parsed);
          }
        } catch {
          setReadIds({});
        }
      })
      .catch(() => {
        if (active) setReadIds({});
      });
    return () => {
      active = false;
    };
  }, [studentId]);

  const persist = useCallback(
    async (next: Record<string, boolean>) => {
      setReadIds(next);
      try {
        await EncryptedStorage.setItem(
          getReadStorageKey(studentId),
          JSON.stringify(next),
        );
      } catch {
        // Ignore storage failure cleanly
      }
    },
    [studentId],
  );

  const isNotificationRead = useCallback(
    (item: NotificationItem): boolean =>
      Boolean(item.isRead || readIds[item.id]),
    [readIds],
  );

  const markAsRead = useCallback(
    async (id: string) => {
      if (readIds[id]) return;
      await persist({...readIds, [id]: true});
    },
    [readIds, persist],
  );

  const markAllAsRead = useCallback(
    async (items: NotificationItem[]) => {
      if (!items.length) return;
      const next = {...readIds};
      items.forEach(item => {
        next[item.id] = true;
      });
      await persist(next);
    },
    [readIds, persist],
  );

  return {readIds, isNotificationRead, markAsRead, markAllAsRead};
}
