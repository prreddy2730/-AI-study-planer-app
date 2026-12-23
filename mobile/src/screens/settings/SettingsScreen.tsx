import React, {useState, useEffect} from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Switch,
  TouchableOpacity,
  TextInput,
  Alert,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useNavigation} from '@react-navigation/native';
import {useQuery, useQueryClient} from '@tanstack/react-query';
import {ScreenHeader} from '@/components/common/ScreenHeader';
import {Button} from '@/components/common/Button';
import {StudyTimePicker} from '@/components/common/StudyTimePicker';
import {AppIcon, type AppIconName} from '@/components/common/AppIcon';
import {useAuthStore} from '@/stores/authStore';
import {useThemeStore, useThemeColors} from '@/stores/themeStore';
import {QK} from '@/constants/queryKeys';
import {useProfile, useUpdateProfile} from '@/hooks/useStudent';
import {updateNotificationPreferences, deleteAccount} from '@/api/student.api';
import {getSubscriptionStatus} from '@/api/subscription.api';
import {
  sendPasswordReset,
  deleteCurrentFirebaseUser,
} from '@/auth/firebaseAuth';
import {calcStudyPeriod} from '@/utils/studyPeriod';
import {getErrorMessage} from '@/utils/errorHandler';
import {SPACING, RADIUS, SHADOWS} from '@/constants/theme';
import {FONTS} from '@/constants/typography';

export function SettingsScreen() {
  const colors = useThemeColors();
  const isLight = colors.mode === 'light';
  const navigation = useNavigation<any>();
  const {mode, setMode} = useThemeStore();
  const {student, logout, updateStudent} = useAuthStore();
  const queryClient = useQueryClient();
  const {data: profile} = useProfile();
  const {mutate: saveProfile, isPending: isSavingStudyPrefs} =
    useUpdateProfile();

  const {data: subscription} = useQuery({
    queryKey: ['subscription', 'status'],
    queryFn: getSubscriptionStatus,
    retry: 0,
  });

  const currentStudent = profile || student;

  const [preferredStudyTime, setPreferredStudyTime] = useState(
    currentStudent?.preferredStudyTime || 'EVENING',
  );
  const [hoursInput, setHoursInput] = useState(
    String(currentStudent?.availableHoursPerDay ?? 2),
  );
  const [pushEnabled, setPushEnabled] = useState(
    currentStudent?.pushNotifications ?? true,
  );
  const [emailEnabled, setEmailEnabled] = useState(
    currentStudent?.emailNotifications ?? true,
  );
  const [isUpdatingNotifs, setIsUpdatingNotifs] = useState(false);
  const [sendingReset, setSendingReset] = useState(false);

  useEffect(() => {
    if (currentStudent) {
      setPushEnabled(currentStudent.pushNotifications ?? true);
      setEmailEnabled(currentStudent.emailNotifications ?? true);
      if (currentStudent.preferredStudyTime) {
        setPreferredStudyTime(currentStudent.preferredStudyTime);
      }
      if (currentStudent.availableHoursPerDay != null) {
        setHoursInput(String(currentStudent.availableHoursPerDay));
      }
    }
  }, [currentStudent]);

  const parsedHours = Math.max(
    0.5,
    Math.min(
      24,
      parseFloat(hoursInput) || currentStudent?.availableHoursPerDay || 2,
    ),
  );
  const livePeriod = calcStudyPeriod(preferredStudyTime, parsedHours);

  const handleSaveStudyPrefs = () => {
    const hrs = parseFloat(hoursInput);
    if (!Number.isFinite(hrs) || hrs < 0.5 || hrs > 24) {
      Alert.alert(
        'Invalid Study Duration',
        'Enter between 0.5 and 24 hours per day.',
      );
      return;
    }
    saveProfile(
      {
        preferredStudyTime,
        availableHoursPerDay: hrs,
      },
      {
        onSuccess: () => {
          Alert.alert(
            'Preferences Synced',
            `Your daily window is now ${calcStudyPeriod(preferredStudyTime, hrs).label}. Both Web and Mobile timetables stay aligned.`,
          );
        },
        onError: err => Alert.alert('Error', getErrorMessage(err)),
      },
    );
  };

  const handleTogglePush = async (value: boolean) => {
    setPushEnabled(value);
    try {
      setIsUpdatingNotifs(true);
      const updated = await updateNotificationPreferences({
        pushNotifications: value,
        emailNotifications: emailEnabled,
      });
      queryClient.setQueryData(QK.PROFILE, updated);
      updateStudent(updated);
    } catch (err) {
      setPushEnabled(!value);
      Alert.alert('Error', getErrorMessage(err));
    } finally {
      setIsUpdatingNotifs(false);
    }
  };

  const handleToggleEmail = async (value: boolean) => {
    setEmailEnabled(value);
    try {
      setIsUpdatingNotifs(true);
      const updated = await updateNotificationPreferences({
        pushNotifications: pushEnabled,
        emailNotifications: value,
      });
      queryClient.setQueryData(QK.PROFILE, updated);
      updateStudent(updated);
    } catch (err) {
      setEmailEnabled(!value);
      Alert.alert('Error', getErrorMessage(err));
    } finally {
      setIsUpdatingNotifs(false);
    }
  };

  const handleLogout = () => {
    Alert.alert('Sign Out', 'Are you sure you want to sign out of your account?', [
      {text: 'Cancel', style: 'cancel'},
      {
        text: 'Sign Out',
        style: 'destructive',
        onPress: async () => {
          queryClient.clear();
          await logout();
        },
      },
    ]);
  };

  const handlePasswordReset = async () => {
    const email = currentStudent?.email?.trim();
    if (!email || sendingReset) {
      Alert.alert('Email Unavailable', 'No account email is associated with this profile.');
      return;
    }
    setSendingReset(true);
    try {
      await sendPasswordReset(email);
      Alert.alert(
        'Reset Email Sent',
        `Password reset instructions have been sent to ${email}. If you only sign in with Google, continue using Google Sign-In.`,
      );
    } catch (err) {
      Alert.alert('Could Not Send Reset Email', getErrorMessage(err));
    } finally {
      setSendingReset(false);
    }
  };

  const handleDeleteAccount = () => {
    Alert.alert(
      'Delete Account Permanently?',
      'This deletes your student profile, subjects, exams, materials, and timetables.',
      [
        {text: 'Cancel', style: 'cancel'},
        {
          text: 'Delete Forever',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteAccount();
              try {
                await deleteCurrentFirebaseUser();
              } catch {
                // Backend account & data are removed; ignore Firebase recent-login edge error and sign out cleanly
              }
              queryClient.clear();
              await logout();
            } catch (err) {
              Alert.alert('Delete Failed', getErrorMessage(err));
            }
          },
        },
      ],
    );
  };

  const adjustHours = (delta: number) => {
    const cur = parseFloat(hoursInput) || 2;
    const next = Math.max(0.5, Math.min(24, Math.round((cur + delta) * 2) / 2));
    setHoursInput(String(next));
  };

  const navItems: {icon: AppIconName; label: string; screen: string; tint: string}[] = [
    {icon: 'book-open', label: 'Manage Subjects', screen: 'Subjects', tint: colors.PRIMARY},
    {icon: 'folder', label: 'Study Materials', screen: 'Materials', tint: colors.INFO},
    {icon: 'bar-chart-2', label: 'Performance Analytics', screen: 'Analytics', tint: colors.SUCCESS},
    {icon: 'users', label: 'Study Together Rooms', screen: 'StudyTogether', tint: colors.SECONDARY},
  ];

  return (
    <SafeAreaView
      style={[styles.container, {backgroundColor: colors.BG_DEEP}]}
      edges={['top']}>
      <ScreenHeader title="Settings" showBack />

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}>
        {/* Appearance */}
        <Text style={[styles.groupTitle, {color: colors.TEXT_SECONDARY}]}>
          Appearance
        </Text>
        <View
          style={[
            styles.groupBox,
            {backgroundColor: colors.BG_SURFACE},
            isLight && SHADOWS.subtle,
          ]}>
          <View
            style={[
              styles.segmentedTrack,
              {backgroundColor: colors.BG_ELEVATED},
            ]}>
            {(
              [
                {key: 'dark', label: 'Dark mode', icon: 'moon' as const},
                {key: 'light', label: 'Light mode', icon: 'sun' as const},
              ] as const
            ).map(t => {
              const active = mode === t.key;
              return (
                <TouchableOpacity
                  key={t.key}
                  onPress={() => setMode(t.key)}
                  activeOpacity={0.8}
                  style={[
                    styles.segmentedBtn,
                    active && {
                      backgroundColor: colors.PRIMARY,
                    },
                  ]}>
                  <AppIcon
                    name={t.icon}
                    size={15}
                    color={active ? colors.TEXT_INVERSE : colors.TEXT_SECONDARY}
                  />
                  <Text
                    style={[
                      styles.segmentedTxt,
                      {
                        color: active
                          ? colors.TEXT_INVERSE
                          : colors.TEXT_PRIMARY,
                      },
                    ]}>
                    {t.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Study Schedule */}
        <Text style={[styles.groupTitle, {color: colors.TEXT_SECONDARY}]}>
          Study Schedule
        </Text>
        <View
          style={[
            styles.groupBox,
            {backgroundColor: colors.BG_SURFACE},
            isLight && SHADOWS.subtle,
          ]}>
          <Text style={[styles.helperTxt, {color: colors.TEXT_SECONDARY}]}>
            Synced between Web and Mobile. Choose a preset or set an exact HH:mm start time.
          </Text>

          <StudyTimePicker
            value={preferredStudyTime}
            onChange={setPreferredStudyTime}
            hoursPerDay={parsedHours}
          />

          <View
            style={[styles.innerDivider, {backgroundColor: colors.BG_BORDER}]}
          />

          <View style={styles.hoursRow}>
            <View>
              <Text style={[styles.rowTitle, {color: colors.TEXT_PRIMARY}]}>
                Daily study target
              </Text>
              <Text style={[styles.rowDesc, {color: colors.TEXT_MUTED}]}>
                Window: {livePeriod.label}
              </Text>
            </View>
            <View
              style={[
                styles.stepperWrap,
                {backgroundColor: colors.BG_ELEVATED},
              ]}>
              <TouchableOpacity
                onPress={() => adjustHours(-0.5)}
                style={styles.stepperBtn}>
                <Text style={[styles.stepperSign, {color: colors.PRIMARY}]}>
                  −
                </Text>
              </TouchableOpacity>
              <TextInput
                style={[styles.hoursInput, {color: colors.TEXT_PRIMARY}]}
                keyboardType="numeric"
                value={hoursInput}
                onChangeText={setHoursInput}
                maxLength={4}
              />
              <TouchableOpacity
                onPress={() => adjustHours(0.5)}
                style={styles.stepperBtn}>
                <Text style={[styles.stepperSign, {color: colors.PRIMARY}]}>
                  +
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          <Button
            label="Save & Sync Preferences"
            icon="check"
            onPress={handleSaveStudyPrefs}
            loading={isSavingStudyPrefs}
            size="md"
          />
        </View>

        {/* Notifications */}
        <Text style={[styles.groupTitle, {color: colors.TEXT_SECONDARY}]}>
          Notifications
        </Text>
        <View
          style={[
            styles.groupList,
            {backgroundColor: colors.BG_SURFACE},
            isLight && SHADOWS.subtle,
          ]}>
          <View style={styles.listRow}>
            <View
              style={[
                styles.rowIconBadge,
                {backgroundColor: colors.PRIMARY + '1C'},
              ]}>
              <AppIcon name="bell" size={16} color={colors.PRIMARY} />
            </View>
            <View style={styles.rowBody}>
              <Text style={[styles.rowTitle, {color: colors.TEXT_PRIMARY}]}>
                Study reminders
              </Text>
              <Text style={[styles.rowDesc, {color: colors.TEXT_MUTED}]}>
                Alerts before your scheduled focus window
              </Text>
            </View>
            <Switch
              value={pushEnabled}
              onValueChange={handleTogglePush}
              disabled={isUpdatingNotifs}
              trackColor={{false: colors.BG_ELEVATED, true: colors.PRIMARY}}
              thumbColor="#FFFFFF"
            />
          </View>

          <View
            style={[styles.rowDivider, {backgroundColor: colors.BG_BORDER}]}
          />

          <View style={styles.listRow}>
            <View
              style={[
                styles.rowIconBadge,
                {backgroundColor: colors.SECONDARY + '1C'},
              ]}>
              <AppIcon name="message-square" size={16} color={colors.SECONDARY} />
            </View>
            <View style={styles.rowBody}>
              <Text style={[styles.rowTitle, {color: colors.TEXT_PRIMARY}]}>
                Email digests
              </Text>
              <Text style={[styles.rowDesc, {color: colors.TEXT_MUTED}]}>
                Weekly timetable & progress summaries
              </Text>
            </View>
            <Switch
              value={emailEnabled}
              onValueChange={handleToggleEmail}
              disabled={isUpdatingNotifs}
              trackColor={{false: colors.BG_ELEVATED, true: colors.PRIMARY}}
              thumbColor="#FFFFFF"
            />
          </View>
        </View>

        {/* Account */}
        <Text style={[styles.groupTitle, {color: colors.TEXT_SECONDARY}]}>
          Account
        </Text>
        <View
          style={[
            styles.groupList,
            {backgroundColor: colors.BG_SURFACE},
            isLight && SHADOWS.subtle,
          ]}>
          <View style={styles.listRow}>
            <View
              style={[
                styles.rowIconBadge,
                {backgroundColor: colors.PRIMARY + '1C'},
              ]}>
              <AppIcon name="user" size={16} color={colors.PRIMARY} />
            </View>
            <View style={styles.rowBody}>
              <Text style={[styles.rowDesc, {color: colors.TEXT_MUTED}]}>
                Signed in as
              </Text>
              <Text
                style={[styles.rowTitle, {color: colors.TEXT_PRIMARY}]}
                numberOfLines={1}>
                {currentStudent?.email || '—'}
              </Text>
            </View>
          </View>

          <View
            style={[styles.rowDivider, {backgroundColor: colors.BG_BORDER}]}
          />

          <TouchableOpacity
            style={styles.listRow}
            activeOpacity={0.75}
            onPress={() => navigation.navigate('Subscription')}>
            <View
              style={[
                styles.rowIconBadge,
                {backgroundColor: colors.WARNING + '1C'},
              ]}>
              <AppIcon name="award" size={16} color={colors.WARNING} />
            </View>
            <View style={styles.rowBody}>
              <Text style={[styles.rowDesc, {color: colors.TEXT_MUTED}]}>
                Plan tier & benefits
              </Text>
              <Text
                style={[
                  styles.rowTitle,
                  {
                    color:
                      subscription?.isPremium || currentStudent?.isPremium
                        ? colors.WARNING
                        : colors.PRIMARY,
                  },
                ]}>
                {subscription?.plan ||
                  (currentStudent?.isPremium ? 'Pro Scholar' : 'Free Plan')}
              </Text>
            </View>
            <AppIcon name="chevron-right" size={17} color={colors.TEXT_MUTED} />
          </TouchableOpacity>

          <View
            style={[styles.rowDivider, {backgroundColor: colors.BG_BORDER}]}
          />

          <TouchableOpacity
            style={styles.listRow}
            activeOpacity={0.75}
            onPress={handlePasswordReset}
            disabled={sendingReset}>
            <View
              style={[
                styles.rowIconBadge,
                {backgroundColor: colors.INFO + '1C'},
              ]}>
              <AppIcon name="lock" size={16} color={colors.INFO} />
            </View>
            <View style={styles.rowBody}>
              <Text style={[styles.rowTitle, {color: colors.TEXT_PRIMARY}]}>
                {sendingReset ? 'Sending reset link...' : 'Send password reset email'}
              </Text>
              <Text style={[styles.rowDesc, {color: colors.TEXT_MUTED}]}>
                Update your Firebase email/password login
              </Text>
            </View>
            <AppIcon name="chevron-right" size={17} color={colors.TEXT_MUTED} />
          </TouchableOpacity>
        </View>

        {/* Workspace Modules */}
        <Text style={[styles.groupTitle, {color: colors.TEXT_SECONDARY}]}>
          Workspace
        </Text>
        <View
          style={[
            styles.groupList,
            {backgroundColor: colors.BG_SURFACE},
            isLight && SHADOWS.subtle,
          ]}>
          {navItems.map((nav, idx) => (
            <React.Fragment key={nav.screen}>
              {idx > 0 && (
                <View
                  style={[styles.rowDivider, {backgroundColor: colors.BG_BORDER}]}
                />
              )}
              <TouchableOpacity
                style={styles.listRow}
                activeOpacity={0.75}
                onPress={() => navigation.navigate(nav.screen)}>
                <View
                  style={[
                    styles.rowIconBadge,
                    {backgroundColor: nav.tint + '1C'},
                  ]}>
                  <AppIcon name={nav.icon} size={16} color={nav.tint} />
                </View>
                <Text
                  style={[
                    styles.rowTitle,
                    {color: colors.TEXT_PRIMARY, flex: 1},
                  ]}>
                  {nav.label}
                </Text>
                <AppIcon
                  name="chevron-right"
                  size={17}
                  color={colors.TEXT_MUTED}
                />
              </TouchableOpacity>
            </React.Fragment>
          ))}
        </View>

        <View style={styles.footerActions}>
          <Button
            label="Sign Out"
            icon="log-out"
            onPress={handleLogout}
            variant="secondary"
            size="lg"
          />

          <TouchableOpacity
            onPress={handleDeleteAccount}
            activeOpacity={0.78}
            style={[
              styles.dangerDeleteBtn,
              {backgroundColor: colors.DANGER + '12'},
            ]}>
            <AppIcon name="trash-2" size={15} color={colors.DANGER} />
            <Text style={[styles.dangerDeleteTxt, {color: colors.DANGER}]}>
              Delete account permanently
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {flex: 1},
  content: {padding: SPACING.MD, paddingBottom: 112},
  groupTitle: {
    fontFamily: FONTS.SEMIBOLD,
    fontSize: 13,
    marginBottom: 8,
    marginLeft: 4,
  },
  groupBox: {
    borderRadius: RADIUS.LG,
    padding: 14,
    gap: 12,
    marginBottom: SPACING.LG,
  },
  groupList: {
    borderRadius: RADIUS.LG,
    overflow: 'hidden',
    marginBottom: SPACING.LG,
  },
  segmentedTrack: {
    flexDirection: 'row',
    borderRadius: RADIUS.MD,
    padding: 4,
    gap: 4,
  },
  segmentedBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 10,
    borderRadius: RADIUS.SM,
  },
  segmentedTxt: {
    fontFamily: FONTS.SEMIBOLD,
    fontSize: 13,
  },
  helperTxt: {
    fontFamily: FONTS.REGULAR,
    fontSize: 12,
    lineHeight: 18,
  },
  innerDivider: {height: 1},
  hoursRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  stepperWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: RADIUS.MD,
    paddingHorizontal: 4,
    height: 40,
  },
  stepperBtn: {
    width: 34,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperSign: {
    fontFamily: FONTS.BOLD,
    fontSize: 18,
  },
  hoursInput: {
    width: 44,
    textAlign: 'center',
    fontFamily: FONTS.BOLD,
    fontSize: 15,
    fontVariant: ['tabular-nums'],
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  rowIconBadge: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowBody: {flex: 1, gap: 1},
  rowTitle: {
    fontFamily: FONTS.SEMIBOLD,
    fontSize: 14,
  },
  rowDesc: {
    fontFamily: FONTS.REGULAR,
    fontSize: 12,
  },
  rowDivider: {
    height: 1,
    marginLeft: 60,
  },
  footerActions: {gap: 10},
  dangerDeleteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: RADIUS.MD,
    paddingVertical: 14,
  },
  dangerDeleteTxt: {
    fontFamily: FONTS.SEMIBOLD,
    fontSize: 14,
  },
});
