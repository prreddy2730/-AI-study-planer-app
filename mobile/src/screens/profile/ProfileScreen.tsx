import React, {useState} from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Alert,
  TouchableOpacity,
  Image,
  ActivityIndicator,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useNavigation} from '@react-navigation/native';
import {useQueryClient} from '@tanstack/react-query';
import DocumentPicker from 'react-native-document-picker';
import {useAuthStore} from '@/stores/authStore';
import {useThemeColors} from '@/stores/themeStore';
import {useProfile, useUpdateProfile} from '@/hooks/useStudent';
import {uploadAvatar} from '@/api/student.api';
import {calcStudyPeriod} from '@/utils/studyPeriod';
import {StudyTimePicker} from '@/components/common/StudyTimePicker';
import {GlassCard} from '@/components/common/GlassCard';
import {AlpineHorizonArt} from '@/components/common/AlpineHorizonArt';
import {FadeSlideIn, OrbitingHalo} from '@/components/common/Motion';
import {Card} from '@/components/common/Card';
import {Button} from '@/components/common/Button';
import {Input} from '@/components/common/Input';
import {AppIcon, type AppIconName} from '@/components/common/AppIcon';
import {LoadingSpinner} from '@/components/common/LoadingSpinner';
import {ScreenHeader} from '@/components/common/ScreenHeader';
import {QK} from '@/constants/queryKeys';
import {SPACING, RADIUS, SHADOWS} from '@/constants/theme';
import {FONTS} from '@/constants/typography';
import {getErrorMessage} from '@/utils/errorHandler';

export function ProfileScreen() {
  const colors = useThemeColors();
  const isLight = colors.mode === 'light';
  const navigation = useNavigation<any>();
  const queryClient = useQueryClient();
  const {student, logout, updateStudent} = useAuthStore();
  const {data: profile, isLoading} = useProfile();
  const {mutate: updateProfile, isPending: isUpdating} = useUpdateProfile();

  const [editing, setEditing] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [fullName, setFullName] = useState(student?.fullName ?? '');
  const [phoneNumber, setPhoneNumber] = useState(student?.phoneNumber ?? '');
  const [collegeName, setCollegeName] = useState(student?.collegeName ?? '');
  const [department, setDepartment] = useState(student?.department ?? '');
  const [semester, setSemester] = useState(student?.semester?.toString() ?? '');
  const [hoursPerDay, setHoursPerDay] = useState(
    student?.availableHoursPerDay?.toString() ?? '2',
  );
  const [windowKey, setWindowKey] = useState(
    student?.preferredStudyTime || 'EVENING',
  );

  const editProfile = () => {
    const current = profile ?? student;
    setWindowKey(current?.preferredStudyTime || 'EVENING');
    setHoursPerDay(String(current?.availableHoursPerDay ?? 2));
    setFullName(current?.fullName ?? '');
    setPhoneNumber(current?.phoneNumber ?? '');
    setCollegeName(current?.collegeName ?? '');
    setDepartment(current?.department ?? '');
    setSemester(current?.semester?.toString() ?? '');
    setEditing(true);
  };

  const handleSave = () => {
    const hrs = Number(hoursPerDay);
    if (!Number.isFinite(hrs) || hrs < 0.5 || hrs > 24) {
      Alert.alert('Study hours', 'Enter between 0.5 and 24 hours per day.');
      return;
    }
    let parsedSemester: number | undefined;
    const trimmedSemester = semester.trim();
    if (trimmedSemester) {
      if (!/^\d+$/.test(trimmedSemester)) {
        Alert.alert('Invalid Semester', 'Enter a whole semester number from 1 to 12.');
        return;
      }
      parsedSemester = parseInt(trimmedSemester, 10);
      if (parsedSemester < 1 || parsedSemester > 12) {
        Alert.alert('Invalid Semester', 'Enter a semester between 1 and 12.');
        return;
      }
    }
    updateProfile(
      {
        fullName: fullName.trim() || undefined,
        phoneNumber: phoneNumber.trim() || undefined,
        collegeName: collegeName.trim() || undefined,
        department: department.trim() || undefined,
        semester: parsedSemester,
        preferredStudyTime: windowKey,
        availableHoursPerDay: hrs,
      },
      {
        onSuccess: () => setEditing(false),
        onError: err => Alert.alert('Error', getErrorMessage(err)),
      },
    );
  };

  const handlePickAvatar = async () => {
    if (uploadingAvatar) return;
    try {
      const picked = await DocumentPicker.pickSingle({
        type: [DocumentPicker.types.images],
      });
      if (picked.size != null && picked.size > 5 * 1024 * 1024) {
        Alert.alert('Image Too Large', 'Profile photos must be under 5 MB.');
        return;
      }
      setUploadingAvatar(true);
      const updated = await uploadAvatar({
        uri: picked.uri,
        name: picked.name || 'avatar.jpg',
        type: picked.type || 'image/jpeg',
      });
      updateStudent(updated);
      queryClient.setQueryData(QK.PROFILE, updated);
      queryClient.invalidateQueries({queryKey: QK.PROFILE});
    } catch (err: any) {
      if (!DocumentPicker.isCancel(err) && err?.code !== 'DOCUMENT_PICKER_CANCELED') {
        Alert.alert('Avatar Upload Failed', getErrorMessage(err));
      }
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleLogout = () => {
    Alert.alert('Logout', 'Are you sure you want to sign out?', [
      {text: 'Cancel', style: 'cancel'},
      {
        text: 'Logout',
        style: 'destructive',
        onPress: async () => {
          queryClient.clear();
          await logout();
        },
      },
    ]);
  };

  if (isLoading && !student) {
    return <LoadingSpinner fullScreen message="Loading profile…" />;
  }

  const displayStudent = profile ?? student;
  const activePeriod = calcStudyPeriod(
    editing ? windowKey : displayStudent?.preferredStudyTime,
    editing
      ? Number(hoursPerDay) || 2
      : displayStudent?.availableHoursPerDay ?? 2,
  );

  const navLinks: {icon: AppIconName; label: string; screen: string; tint: string}[] = [
    {icon: 'settings', label: 'Settings & Theme', screen: 'Settings', tint: colors.PRIMARY},
    {icon: 'award', label: 'Subscription & Plan', screen: 'Subscription', tint: colors.ACCENT},
    {icon: 'bell', label: 'Notifications', screen: 'Notifications', tint: colors.INFO},
    {icon: 'book-open', label: 'Subjects & Marks', screen: 'Subjects', tint: colors.SECONDARY},
    {icon: 'compass', label: 'YouTube & Study Picks', screen: 'StudyRecommendations', tint: colors.PRIMARY},
    {icon: 'clock', label: 'Smart Focus & Soundscapes', screen: 'SmartFocus', tint: colors.PRIMARY},
    {icon: 'zap', label: 'Mock Exam Simulator', screen: 'MockExam', tint: colors.WARNING},
    {icon: 'calendar', label: 'Calendar Sync & Reminders', screen: 'CalendarSync', tint: colors.INFO},
    {icon: 'folder', label: 'Study Materials', screen: 'Materials', tint: colors.INFO},
    {icon: 'users', label: 'Study Together Rooms', screen: 'StudyTogether', tint: colors.WARNING},
    {icon: 'bar-chart-2', label: 'Performance Analytics', screen: 'Analytics', tint: colors.SUCCESS},
  ];

  return (
    <SafeAreaView
      style={[styles.container, {backgroundColor: colors.BG_DEEP}]}
      edges={['top']}>
      <ScreenHeader
        title="Profile"
        rightElement={
          !editing ? (
            <TouchableOpacity
              onPress={editProfile}
              style={[
                styles.editPill,
                {backgroundColor: colors.PRIMARY + '1A'},
              ]}>
              <AppIcon name="edit-2" size={13} color={colors.PRIMARY} />
              <Text style={[styles.editLink, {color: colors.PRIMARY}]}>
                Edit
              </Text>
            </TouchableOpacity>
          ) : undefined
        }
      />

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}>
        {/* Identity Hero Card inside Optical Glass */}
        <FadeSlideIn delay={20}>
          <GlassCard
            ambientTone="teal"
            shimmer
            padding={18}
            style={styles.identityGlassWrap}
            contentStyle={styles.identityCard}>
            <AlpineHorizonArt
              height={130}
              variant="analytics"
              style={styles.identityArt}
            />
            <OrbitingHalo size={88} color={colors.PRIMARY}>
              <TouchableOpacity
                onPress={handlePickAvatar}
                activeOpacity={0.82}
                disabled={uploadingAvatar}
                accessibilityLabel="Change profile photo">
                {displayStudent?.profilePictureUrl ? (
                  <Image
                    source={{uri: displayStudent.profilePictureUrl}}
                    style={[styles.avatarImg, {borderColor: colors.PRIMARY}]}
                  />
                ) : (
                  <View
                    style={[
                      styles.avatar,
                      {backgroundColor: colors.PRIMARY + '24'},
                    ]}>
                    <Text style={[styles.avatarText, {color: colors.PRIMARY}]}>
                      {displayStudent?.fullName?.[0]?.toUpperCase() ??
                        displayStudent?.email?.[0]?.toUpperCase() ??
                        'S'}
                    </Text>
                  </View>
                )}
                <View
                  style={[
                    styles.avatarEditBadge,
                    {
                      backgroundColor: colors.PRIMARY,
                      borderColor: colors.BG_SURFACE,
                    },
                  ]}>
                  {uploadingAvatar ? (
                    <ActivityIndicator size={10} color={colors.TEXT_INVERSE} />
                  ) : (
                    <AppIcon name="edit-2" size={10} color={colors.TEXT_INVERSE} />
                  )}
                </View>
              </TouchableOpacity>
            </OrbitingHalo>
            <Text style={[styles.name, {color: colors.TEXT_PRIMARY}]}>
              {displayStudent?.fullName ?? 'Student'}
            </Text>
            <Text style={[styles.email, {color: colors.TEXT_SECONDARY}]}>
              {displayStudent?.email}
            </Text>
            {displayStudent?.isPremium && (
              <View
                style={[
                  styles.premiumBadge,
                  {backgroundColor: colors.WARNING + '20'},
                ]}>
                <AppIcon name="award" size={12} color={colors.WARNING} />
                <Text style={[styles.premiumText, {color: colors.WARNING}]}>
                  Pro Scholar
                </Text>
              </View>
            )}

            {/* Compact Stats Strip inside Identity Hero */}
            <View
              style={[styles.statsRow, {borderTopColor: colors.BG_BORDER}]}>
              <View style={styles.statCell}>
                <Text style={[styles.statVal, {color: colors.WARNING}]}>
                  {displayStudent?.studyStreak ?? 0}d
                </Text>
                <Text style={[styles.statLbl, {color: colors.TEXT_MUTED}]}>
                  Streak
                </Text>
              </View>
              <View
                style={[styles.statDivider, {backgroundColor: colors.BG_BORDER}]}
              />
              <View style={styles.statCell}>
                <Text style={[styles.statVal, {color: colors.PRIMARY}]}>
                  {displayStudent?.availableHoursPerDay ?? 2}h/day
                </Text>
                <Text
                  style={[styles.statLbl, {color: colors.TEXT_MUTED}]}
                  numberOfLines={1}>
                  {activePeriod.label}
                </Text>
              </View>
              {displayStudent?.semester ? (
                <>
                  <View
                    style={[
                      styles.statDivider,
                      {backgroundColor: colors.BG_BORDER},
                    ]}
                  />
                  <View style={styles.statCell}>
                    <Text style={[styles.statVal, {color: colors.SECONDARY}]}>
                      Sem {displayStudent.semester}
                    </Text>
                    <Text style={[styles.statLbl, {color: colors.TEXT_MUTED}]}>
                      Term
                    </Text>
                  </View>
                </>
              ) : null}
            </View>
          </GlassCard>
        </FadeSlideIn>

        {/* Academic Details / Edit Form */}
        <Text style={[styles.groupTitle, {color: colors.TEXT_SECONDARY}]}>
          Academic Details
        </Text>
        <Card style={styles.infoCard}>
          {editing ? (
            <View style={{gap: 10}}>
              <Text style={[styles.subLabel, {color: colors.TEXT_SECONDARY}]}>
                Daily Study Window ({activePeriod.label})
              </Text>
              <StudyTimePicker
                value={windowKey}
                onChange={setWindowKey}
                hoursPerDay={Number(hoursPerDay) || 2}
              />
              <Input
                label="Full Name"
                value={fullName}
                onChangeText={setFullName}
                placeholder="Your full name"
              />
              <Input
                label="Phone Number"
                value={phoneNumber}
                onChangeText={setPhoneNumber}
                placeholder="+1 555 010 9988"
                keyboardType="phone-pad"
              />
              <Input
                label="College / University"
                value={collegeName}
                onChangeText={setCollegeName}
                placeholder="College name"
              />
              <Input
                label="Department"
                value={department}
                onChangeText={setDepartment}
                placeholder="e.g. Computer Science"
              />
              <View style={styles.row}>
                <Input
                  label="Semester"
                  value={semester}
                  onChangeText={setSemester}
                  keyboardType="numeric"
                  placeholder="4"
                  containerStyle={{flex: 1}}
                />
                <Input
                  label="Study Hrs/Day"
                  value={hoursPerDay}
                  onChangeText={setHoursPerDay}
                  keyboardType="numeric"
                  placeholder="2"
                  containerStyle={{flex: 1}}
                />
              </View>
              <View style={styles.editActions}>
                <Button
                  label="Cancel"
                  onPress={() => setEditing(false)}
                  variant="ghost"
                  size="sm"
                  style={{flex: 1}}
                />
                <Button
                  label="Save Profile"
                  onPress={handleSave}
                  loading={isUpdating}
                  size="sm"
                  style={{flex: 1}}
                />
              </View>
            </View>
          ) : (
            <View>
              {[
                {label: 'Study window', value: activePeriod.label, highlight: true},
                {label: 'College', value: displayStudent?.collegeName ?? 'Not set'},
                {label: 'Department', value: displayStudent?.department ?? 'Not set'},
                {label: 'Phone', value: displayStudent?.phoneNumber ?? 'Not set'},
              ].map((item, idx) => (
                <View
                  key={item.label}
                  style={[
                    styles.infoRow,
                    idx > 0 && {
                      borderTopWidth: 1,
                      borderTopColor: colors.BG_BORDER,
                    },
                  ]}>
                  <Text style={[styles.infoLabel, {color: colors.TEXT_MUTED}]}>
                    {item.label}
                  </Text>
                  <Text
                    style={[
                      styles.infoValue,
                      {
                        color: item.highlight
                          ? colors.PRIMARY
                          : colors.TEXT_PRIMARY,
                      },
                    ]}>
                    {item.value}
                  </Text>
                </View>
              ))}
            </View>
          )}
        </Card>

        {/* Quick Management Links */}
        <Text style={[styles.groupTitle, {color: colors.TEXT_SECONDARY}]}>
          Navigation & Tools
        </Text>
        <View
          style={[
            styles.groupList,
            {backgroundColor: colors.BG_SURFACE},
            isLight && SHADOWS.subtle,
          ]}>
          {navLinks.map((nav, idx) => (
            <React.Fragment key={nav.screen}>
              {idx > 0 && (
                <View
                  style={[styles.divider, {backgroundColor: colors.BG_BORDER}]}
                />
              )}
              <TouchableOpacity
                style={styles.navRow}
                activeOpacity={0.75}
                onPress={() => navigation.navigate(nav.screen)}>
                <View
                  style={[
                    styles.navIconBadge,
                    {backgroundColor: nav.tint + '1C'},
                  ]}>
                  <AppIcon name={nav.icon} size={16} color={nav.tint} />
                </View>
                <Text style={[styles.navRowLabel, {color: colors.TEXT_PRIMARY}]}>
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

        <Button
          label="Sign Out"
          icon="log-out"
          onPress={handleLogout}
          variant="danger"
          size="lg"
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {flex: 1},
  content: {padding: SPACING.MD, paddingBottom: 112},
  editPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADIUS.FULL,
  },
  editLink: {fontFamily: FONTS.SEMIBOLD, fontSize: 13},
  identityGlassWrap: {
    marginBottom: SPACING.LG,
  },
  identityArt: {
    position: 'absolute',
    bottom: -18,
    left: -18,
    right: -18,
    opacity: 0.55,
  },
  identityCard: {
    alignItems: 'center',
  },
  avatar: {
    width: 70,
    height: 70,
    borderRadius: 35,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarImg: {
    width: 70,
    height: 70,
    borderRadius: 35,
    borderWidth: 2,
  },
  avatarEditBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: {
    fontFamily: FONTS.BOLD,
    fontSize: 21,
    letterSpacing: -0.4,
    marginTop: 10,
  },
  avatarText: {fontFamily: FONTS.BOLD, fontSize: 28},
  email: {fontFamily: FONTS.REGULAR, fontSize: 13, marginTop: 2},
  premiumBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: RADIUS.FULL,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginTop: 8,
  },
  premiumText: {fontFamily: FONTS.BOLD, fontSize: 11},
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    borderTopWidth: 1,
    marginTop: 16,
    paddingTop: 14,
  },
  statCell: {flex: 1, alignItems: 'center', paddingHorizontal: 4},
  statDivider: {width: 1, height: 28},
  statVal: {
    fontFamily: FONTS.BOLD,
    fontSize: 16,
    fontVariant: ['tabular-nums'],
  },
  statLbl: {
    fontFamily: FONTS.MEDIUM,
    fontSize: 11,
    marginTop: 2,
    textAlign: 'center',
  },
  groupTitle: {
    fontFamily: FONTS.SEMIBOLD,
    fontSize: 13,
    marginBottom: 8,
    marginLeft: 4,
  },
  infoCard: {
    marginBottom: SPACING.LG,
    paddingVertical: 4,
    paddingHorizontal: 16,
  },
  subLabel: {fontFamily: FONTS.SEMIBOLD, fontSize: 12, marginTop: 8},
  row: {flexDirection: 'row', gap: SPACING.SM},
  editActions: {flexDirection: 'row', gap: SPACING.SM, marginVertical: 8},
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 13,
  },
  infoLabel: {fontFamily: FONTS.REGULAR, fontSize: 13},
  infoValue: {fontFamily: FONTS.SEMIBOLD, fontSize: 13},
  groupList: {
    borderRadius: RADIUS.LG,
    overflow: 'hidden',
    marginBottom: SPACING.LG,
  },
  divider: {height: 1, marginLeft: 60},
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  navIconBadge: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navRowLabel: {fontFamily: FONTS.SEMIBOLD, fontSize: 14, flex: 1},
});
