import React, {useMemo} from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  RefreshControl,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useNavigation} from '@react-navigation/native';
import {ScreenHeader} from '@/components/common/ScreenHeader';
import {Card} from '@/components/common/Card';
import {AppIcon, type AppIconName} from '@/components/common/AppIcon';
import {EmptyState} from '@/components/common/EmptyState';
import {ErrorState} from '@/components/common/ErrorState';
import {LoadingSpinner} from '@/components/common/LoadingSpinner';
import {
  useNotifications,
  useNotificationReadState,
} from '@/hooks/useNotifications';
import type {NotificationItem} from '@/api/notifications.api';
import {useThemeColors} from '@/stores/themeStore';
import {SPACING, RADIUS} from '@/constants/theme';
import {FONTS} from '@/constants/typography';
import {formatRelativeTime} from '@/utils/dateUtils';

function getNotificationIcon(type: string): AppIconName {
  switch (type) {
    case 'EXAM_ALERT':
      return 'clipboard';
    case 'LOW_PERFORMANCE':
      return 'trending-up';
    case 'STUDY_ROOM':
      return 'users';
    case 'STREAK_ALERT':
      return 'zap';
    default:
      return 'bell';
  }
}

export function NotificationsScreen() {
  const colors = useThemeColors();
  const navigation = useNavigation<any>();
  const {
    data: notifications = [],
    isLoading,
    isRefetching,
    error,
    refetch,
  } = useNotifications();
  const {isNotificationRead, markAsRead, markAllAsRead} =
    useNotificationReadState();

  const unreadCount = useMemo(
    () => notifications.filter((n: NotificationItem) => !isNotificationRead(n)).length,
    [notifications, isNotificationRead],
  );

  const navigateFromActionUrl = (actionUrl?: string | null) => {
    if (!actionUrl) return;
    const clean = actionUrl.trim();
    if (clean.startsWith('/study-together/')) {
      const code = clean.split('/').filter(Boolean).pop()?.toUpperCase();
      navigation.navigate('StudyTogether', code ? {roomCode: code} : undefined);
      return;
    }
    if (clean.startsWith('/study-together')) {
      navigation.navigate('StudyTogether');
      return;
    }
    if (clean.startsWith('/exams')) {
      navigation.navigate('Exams');
      return;
    }
    if (clean.startsWith('/timetable')) {
      navigation.navigate('Timetable');
      return;
    }
    if (clean.startsWith('/priority') || clean.startsWith('/performance') || clean.startsWith('/analytics')) {
      navigation.navigate('Analytics');
      return;
    }
    if (clean.startsWith('/subjects')) {
      navigation.navigate('Subjects');
      return;
    }
    if (clean.startsWith('/materials')) {
      navigation.navigate('Materials');
      return;
    }
    if (clean.startsWith('/settings')) {
      navigation.navigate('Settings');
      return;
    }
    if (clean.startsWith('/dashboard')) {
      navigation.navigate('Home', {screen: 'Dashboard'});
    }
  };

  const handlePressItem = async (item: NotificationItem) => {
    await markAsRead(item.id);
    navigateFromActionUrl(item.actionUrl);
  };

  if (isLoading && notifications.length === 0) {
    return (
      <LoadingSpinner
        fullScreen
        message="Checking your exam & study alerts..."
      />
    );
  }

  if (error && notifications.length === 0) {
    return <ErrorState error={error} onRetry={refetch} />;
  }

  return (
    <SafeAreaView
      style={[styles.container, {backgroundColor: colors.BG_DEEP}]}
      edges={['top']}>
      <ScreenHeader
        title="Notifications"
        subtitle={
          unreadCount > 0 ? `${unreadCount} unread updates` : 'All caught up'
        }
        showBack
        rightElement={
          unreadCount > 0 ? (
            <TouchableOpacity
              onPress={() => markAllAsRead(notifications)}
              style={[
                styles.markAllBtn,
                {
                  backgroundColor: colors.PRIMARY + '1A',
                  borderColor: colors.PRIMARY + '44',
                },
              ]}>
              <AppIcon name="check" size={13} color={colors.PRIMARY} />
              <Text style={[styles.markAllTxt, {color: colors.PRIMARY}]}>
                Mark read
              </Text>
            </TouchableOpacity>
          ) : undefined
        }
      />

      <FlatList
        data={notifications}
        keyExtractor={item => item.id}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={refetch}
            tintColor={colors.PRIMARY}
          />
        }
        ListEmptyComponent={
          <EmptyState
            icon="bell"
            title="No notifications right now"
            subtitle="Alerts appear here for upcoming exams, low subject averages, streaks, and active study rooms."
          />
        }
        renderItem={({item}) => {
          const read = isNotificationRead(item);
          const priorityColor =
            item.priority === 'HIGH'
              ? colors.DANGER
              : item.priority === 'MEDIUM'
              ? colors.WARNING
              : colors.PRIMARY;

          return (
            <TouchableOpacity
              activeOpacity={0.78}
              onPress={() => handlePressItem(item)}>
              <Card
                style={[
                  styles.itemCard,
                  !read && {borderColor: priorityColor + '66'},
                  read && styles.readCard,
                ]}>
                <View style={styles.rowTop}>
                  <View
                    style={[
                      styles.iconWrap,
                      {backgroundColor: priorityColor + '1A'},
                    ]}>
                    <AppIcon
                      name={getNotificationIcon(item.type)}
                      size={17}
                      color={priorityColor}
                    />
                  </View>

                  <View style={{flex: 1, gap: 4}}>
                    <View style={styles.titleLine}>
                      <Text
                        style={[styles.itemTitle, {color: colors.TEXT_PRIMARY}]}
                        numberOfLines={2}>
                        {item.title}
                      </Text>
                      {!read && (
                        <View
                          style={[
                            styles.unreadDot,
                            {backgroundColor: priorityColor},
                          ]}
                        />
                      )}
                    </View>
                    <Text
                      style={[
                        styles.itemMsg,
                        {color: colors.TEXT_SECONDARY},
                      ]}>
                      {item.message}
                    </Text>

                    <View style={styles.metaRow}>
                      <View
                        style={[
                          styles.priorityPill,
                          {backgroundColor: priorityColor + '18'},
                        ]}>
                        <Text
                          style={[styles.priorityTxt, {color: priorityColor}]}>
                          {item.priority || 'INFO'}
                        </Text>
                      </View>
                      {item.createdAt ? (
                        <Text
                          style={[styles.timeTxt, {color: colors.TEXT_MUTED}]}>
                          {formatRelativeTime(item.createdAt)}
                        </Text>
                      ) : null}
                      {item.actionUrl ? (
                        <Text style={[styles.openTxt, {color: colors.PRIMARY}]}>
                          Open →
                        </Text>
                      ) : null}
                    </View>
                  </View>
                </View>
              </Card>
            </TouchableOpacity>
          );
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {flex: 1},
  markAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.FULL,
    borderWidth: 1,
  },
  markAllTxt: {
    fontFamily: FONTS.SEMIBOLD,
    fontSize: 12,
  },
  listContent: {
    padding: SPACING.MD,
    paddingBottom: 100,
    gap: SPACING.SM + 2,
  },
  itemCard: {
    paddingVertical: SPACING.MD,
  },
  readCard: {
    opacity: 0.78,
  },
  rowTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SPACING.SM + 2,
  },
  iconWrap: {
    width: 38,
    height: 38,
    borderRadius: RADIUS.MD,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  titleLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  itemTitle: {
    flex: 1,
    fontFamily: FONTS.BOLD,
    fontSize: 14.5,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  itemMsg: {
    fontFamily: FONTS.REGULAR,
    fontSize: 13,
    lineHeight: 19,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 4,
  },
  priorityPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: RADIUS.FULL,
  },
  priorityTxt: {
    fontFamily: FONTS.BOLD,
    fontSize: 10,
  },
  timeTxt: {
    fontFamily: FONTS.REGULAR,
    fontSize: 11.5,
    flex: 1,
  },
  openTxt: {
    fontFamily: FONTS.SEMIBOLD,
    fontSize: 12,
  },
});
