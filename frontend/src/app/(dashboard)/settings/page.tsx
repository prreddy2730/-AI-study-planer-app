'use client';
/* eslint-disable react-hooks/set-state-in-effect */

import React, { useEffect, useId, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { PageHeader } from '@/components/layout/PageHeader';
import { AppButton } from '@/components/ui/AppButton';
import { AppInput } from '@/components/ui/AppInput';
import { useTheme, type Theme } from '@/hooks/useTheme';
import { useSoundPreference } from '@/hooks/useSoundPreference';
import { useDialog } from '@/hooks/useDialog';
import { useAuthStore } from '@/stores/authStore';
import { authApi } from '@/api/auth.api';
import { StudentProfile } from '@/types/api.types';
import { QK } from '@/constants/queryKeys';
import { Moon, Sun, Monitor, Volume2, User, Bell, LogOut, Building2, Phone, GraduationCap, Camera, Shield, Clock, AlertTriangle, Key, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import styles from './settings.module.css';
import { useToast } from '@/components/ui/ToastProvider';
import AvatarImage from '@/components/common/AvatarImage';
import { sendPasswordResetEmail, signOut } from 'firebase/auth';
import { auth } from '@/lib/firebase';
import { AppError } from '@/utils/errorHandler';
import {
  calcStudyPeriod,
  studyStart,
} from '@/utils/studyPeriodUtils';

const SEMESTER_OPTIONS = [
  { value: '1', label: '1st Year (Semester 1)' },
  { value: '2', label: '1st Year (Semester 2)' },
  { value: '3', label: '2nd Year (Semester 3)' },
  { value: '4', label: '2nd Year (Semester 4)' },
  { value: '5', label: '3rd Year (Semester 5)' },
  { value: '6', label: '3rd Year (Semester 6)' },
  { value: '7', label: '4th Year (Semester 7)' },
  { value: '8', label: '4th Year (Semester 8)' },
  { value: '9', label: '5th Year / Other' },
];
const DEPARTMENTS = [
  'Computer Science', 'Information Technology', 'Electronics', 'Electrical',
  'Mechanical', 'Civil', 'Chemical', 'Biomedical', 'Mathematics', 'Physics',
  'Commerce', 'Arts', 'Other'
];

/**
 * "System" is a real, distinct choice, not the absence of one — the old two-state
 * button could not express it, so following the OS was unreachable once anyone
 * had clicked the toggle even by accident.
 */
const THEME_OPTIONS: Array<{ value: Theme; label: string; icon: typeof Sun; id: string }> = [
  { value: 'light', label: 'Light', icon: Sun, id: 'settings-theme-light' },
  { value: 'dark', label: 'Dark', icon: Moon, id: 'settings-theme-dark' },
  { value: 'system', label: 'System', icon: Monitor, id: 'settings-theme-system' },
];

const THEME_DESCRIPTION: Record<Theme, string> = {
  light: 'Always light, whatever this device is set to',
  dark: 'Always dark, whatever this device is set to',
  system: 'Follows your device appearance setting',
};

const SECTIONS = [
  { id: 'section-profile', label: 'Profile', icon: User },
  { id: 'section-security', label: 'Security & Access', icon: Shield },
  { id: 'section-study-preferences', label: 'Study Preferences', icon: Clock },
  { id: 'section-notifications', label: 'Notifications', icon: Bell },
  { id: 'section-appearance', label: 'Appearance', icon: Sun },
  { id: 'section-danger', label: 'Danger Zone', icon: AlertTriangle, isDanger: true },
];

const profileSchema = z.object({
  name: z.string().min(1, 'Name is required').max(80),
  collegeName: z.string().max(200).optional(),
  semester: z.string().optional(),
  department: z.string().optional(),
  phoneNumber: z.string().max(20).optional(),
});

type ProfileFormData = z.infer<typeof profileSchema>;

export default function SettingsPage() {
  const { theme, setTheme } = useTheme();
  const { soundEnabled, setSoundEnabled } = useSoundPreference();
  const { user, setUser, clearAuth } = useAuthStore();
  const { toast } = useToast();
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const queryClient = useQueryClient();

  // Navigation & active section tracking
  const [activeSection, setActiveSection] = useState('section-profile');

  // Keep the forms mounted so unsaved edits survive section changes.
  useEffect(() => {
    const openHash = () => {
      const id = window.location.hash.slice(1);
      setActiveSection(SECTIONS.some(section => section.id === id) ? id : 'section-profile');
    };
    openHash();
    window.addEventListener('hashchange', openHash);
    return () => window.removeEventListener('hashchange', openHash);
  }, []);

  const selectSection = (id: string) => {
    setActiveSection(id);
    window.history.replaceState(window.history.state, '', '#' + id);
    document.getElementById('main-content')?.scrollTo({ top: 0 });
  };

  const { data: fetchedProfile } = useQuery({
    queryKey: ['studentProfile'],
    queryFn: () => authApi.getMe(),
    staleTime: 1000 * 30,
  });

  const activeUser = fetchedProfile || user;

  const departmentOptions = activeUser?.department && !DEPARTMENTS.includes(activeUser.department)
    ? [activeUser.department, ...DEPARTMENTS]
    : DEPARTMENTS;

  // Avatar upload state
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [avatarProgress, setAvatarProgress] = useState(0);
  const [avatarError, setAvatarError] = useState<string | null>(null);

  // Security / Password reset state
  const [pwdResetLoading, setPwdResetLoading] = useState(false);
  const [pwdResetCooldown, setPwdResetCooldown] = useState(0);
  const [pwdResetMsg, setPwdResetMsg] = useState<{ text: string; error?: boolean } | null>(null);

  useEffect(() => {
    if (pwdResetCooldown <= 0) return;
    const timer = setInterval(() => {
      setPwdResetCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [pwdResetCooldown]);

  // Student study preferences state
  const [studyDuration, setStudyDuration] = useState('2');
  const [studyTime, setStudyTime] = useState('17:00');
  const [prefSaved, setPrefSaved] = useState(false);

  // Danger Zone state
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const handleAvatarClick = () => {
    fileInputRef.current?.click();
  };

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const ALLOWED = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
    if (!ALLOWED.includes(file.type)) {
      setAvatarError('Only JPG, PNG, WEBP, or GIF images are allowed.');
      toast.error('Only JPG, PNG, WEBP, or GIF images are allowed.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setAvatarError('Image must be under 5MB.');
      toast.error('Image must be under 5MB.');
      return;
    }

    setAvatarError(null);
    setAvatarUploading(true);
    setAvatarProgress(30);

    try {
      const updatedProfile = await authApi.uploadAvatar(file);
      setAvatarProgress(100);
      setUser(updatedProfile);
      queryClient.setQueryData(['studentProfile'], updatedProfile);
      queryClient.invalidateQueries({ queryKey: ['studentProfile'] });
      toast.success('Profile photo updated successfully!');
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Upload failed. Please try again.';
      setAvatarError(message);
      toast.error(message);
    } finally {
      setAvatarUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
      setTimeout(() => setAvatarProgress(0), 1200);
    }
  };

  // Notification preferences
  const [emailNotifs, setEmailNotifs] = useState<boolean>(activeUser?.emailNotifications ?? true);
  const [pushNotifs, setPushNotifs] = useState<boolean>(activeUser?.pushNotifications ?? false);
  const [examReminders, setExamReminders] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('settings-examReminders');
      return saved !== null ? JSON.parse(saved) : true;
    } catch {
      return true;
    }
  });
  const [nlpAlerts, setNlpAlerts] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('settings-nlpAlerts');
      return saved !== null ? JSON.parse(saved) : true;
    } catch {
      return true;
    }
  });
  const [notifSaved, setNotifSaved] = useState(false);

  // Browser notification hardware state
  type BrowserNotifState = 'granted' | 'denied' | 'default' | 'unsupported';
  const [browserNotifState, setBrowserNotifState] = useState<BrowserNotifState>('default');

  useEffect(() => {
    if (typeof window === 'undefined' || typeof Notification === 'undefined' || !Notification || typeof Notification.permission !== 'string') {
      setBrowserNotifState('unsupported');
    } else {
      setBrowserNotifState(Notification.permission as BrowserNotifState);
    }
  }, []);

  const handleRequestBrowserPermission = async () => {
    if (typeof window === 'undefined' || typeof Notification === 'undefined' || !Notification || typeof Notification.requestPermission !== 'function') {
      toast.error('Browser notifications are not supported on this device.');
      return;
    }
    try {
      const permission = await Notification.requestPermission();
      setBrowserNotifState(permission as BrowserNotifState);
      if (permission === 'granted') {
        toast.success('Browser notification permission granted!');
      } else if (permission === 'denied') {
        toast.error('Browser notification permission was denied. You can enable it in browser settings.');
      }
    } catch {
      toast.error('Could not request notification permission.');
    }
  };

  const notifsInitializedRef = useRef(false);
  const prefsEditedRef = useRef(false);

  useEffect(() => {
    if (activeUser && !notifsInitializedRef.current) {
      setEmailNotifs(activeUser.emailNotifications ?? true);
      setPushNotifs(activeUser.pushNotifications ?? false);
      notifsInitializedRef.current = true;
    }
  }, [activeUser]);

  useEffect(() => {
    try {
      localStorage.setItem('settings-examReminders', JSON.stringify(examReminders));
    } catch {
      // Silently fail
    }
  }, [examReminders]);

  useEffect(() => {
    try {
      localStorage.setItem('settings-nlpAlerts', JSON.stringify(nlpAlerts));
    } catch {
      // Silently fail
    }
  }, [nlpAlerts]);

  // Keep late profile responses from replacing a draft.
  const activePrefTime = studyStart(activeUser?.preferredStudyTime);
  const activePrefDuration = String(activeUser?.availableHoursPerDay ?? 2);
  useEffect(() => {
    if (!prefsEditedRef.current) {
      setStudyTime(activePrefTime);
      setStudyDuration(activePrefDuration);
    }
  }, [activePrefTime, activePrefDuration]);
  const hours = Number(studyDuration);
  const period = calcStudyPeriod(studyTime, hours);
  const invalidDuration = !Number.isFinite(hours) || hours < 0.5 || hours > 24 || !Number.isInteger(hours * 10);
  const invalidPeriod = !studyTime || invalidDuration || period.crossesMidnight;
  const isPrefDirty = studyTime !== activePrefTime || hours !== Number(activePrefDuration);


  const activeEmailNotifs = activeUser?.emailNotifications ?? true;
  const activePushNotifs = activeUser?.pushNotifications ?? false;
  const isNotifDirty = emailNotifs !== activeEmailNotifs || pushNotifs !== activePushNotifs;

  const initializedRef = useRef(false);
  const lastSyncedProfileRef = useRef<StudentProfile | null>(null);

  const { register, handleSubmit, reset, setError, formState: { errors, isSubmitting, isDirty } } = useForm<ProfileFormData>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      name: activeUser?.fullName || activeUser?.name || '',
      collegeName: activeUser?.collegeName || '',
      semester: activeUser?.semester != null ? String(activeUser.semester) : '',
      department: activeUser?.department || '',
      phoneNumber: activeUser?.phoneNumber || '',
    },
  });

  // Sync fresh fetchedProfile into auth store safely when reference changes from React Query
  useEffect(() => {
    if (fetchedProfile && lastSyncedProfileRef.current !== fetchedProfile) {
      lastSyncedProfileRef.current = fetchedProfile;
      setUser(fetchedProfile);
    }
  }, [fetchedProfile, setUser]);

  // Prepopulate form values once initialized or on clean profile refresh
  useEffect(() => {
    if (fetchedProfile) {
      if (!initializedRef.current || !isDirty) {
        reset({
          name: fetchedProfile.fullName || fetchedProfile.name || '',
          collegeName: fetchedProfile.collegeName || '',
          semester: fetchedProfile.semester != null ? String(fetchedProfile.semester) : '',
          department: fetchedProfile.department || '',
          phoneNumber: fetchedProfile.phoneNumber || '',
        });
        initializedRef.current = true;
      }
    } else if (user && !initializedRef.current) {
      reset({
        name: user.fullName || user.name || '',
        collegeName: user.collegeName || '',
        semester: user.semester != null ? String(user.semester) : '',
        department: user.department || '',
        phoneNumber: user.phoneNumber || '',
      });
      initializedRef.current = true;
    }
  }, [fetchedProfile, user, isDirty, reset]);

  const [profileSaved, setProfileSaved] = useState(false);

  const { mutate: saveProfile, isPending, isSuccess } = useMutation({
    mutationFn: (data: ProfileFormData) => authApi.updateMe({
      name: data.name.trim(),
      collegeName: data.collegeName?.trim() ?? '',
      semester: data.semester ? parseInt(data.semester, 10) : undefined,
      department: data.department?.trim() ?? '',
      phoneNumber: data.phoneNumber?.trim() ?? '',
    }),
    onSuccess: (updated) => {
      setUser(updated);
      queryClient.setQueryData(['studentProfile'], updated);
      queryClient.invalidateQueries({ queryKey: ['studentProfile'] });
      toast.success('Student profile updated successfully!');
      setProfileSaved(true);
      setTimeout(() => setProfileSaved(false), 3500);
      reset({
        name: updated.fullName || updated.name || '',
        collegeName: updated.collegeName || '',
        semester: updated.semester != null ? String(updated.semester) : '',
        department: updated.department || '',
        phoneNumber: updated.phoneNumber || '',
      });
    },
    onError: (err: unknown) => {
      const msg = err instanceof Error ? err.message : 'Failed to update profile. Please try again.';
      if (err instanceof AppError && err.fieldErrors) {
        Object.entries(err.fieldErrors).forEach(([field, message]) => {
          setError(field as keyof ProfileFormData, { type: 'server', message: String(message) });
        });
      }
      if (msg.toLowerCase().includes('phone')) {
        setError('phoneNumber', { type: 'server', message: msg });
      }
      toast.error(msg);
    },
  });

  const { mutate: saveNotifications, isPending: isNotifPending } = useMutation({
    mutationFn: (data: { emailNotifications: boolean; pushNotifications: boolean }) => authApi.updateNotifications(data),
    onSuccess: (updated) => {
      setUser(updated);
      queryClient.setQueryData(['studentProfile'], updated);
      queryClient.invalidateQueries({ queryKey: ['studentProfile'] });
      toast.success('Academic notifications updated!');
      setNotifSaved(true);
      setTimeout(() => setNotifSaved(false), 3000);
    },
    onError: (err: unknown) => {
      const msg = err instanceof Error ? err.message : 'Failed to update notifications.';
      toast.error(msg);
    },
  });

  const handleSaveNotifications = () => {
    saveNotifications({ emailNotifications: emailNotifs, pushNotifications: pushNotifs });
  };

  // Persist study preferences to the backend. These drive automated timetable generation:
  const { mutate: savePreferences, isPending: isPrefPending } = useMutation({
    mutationFn: () => authApi.updateMe({
      preferredStudyTime: studyTime,
      availableHoursPerDay: hours,
    }),
    onSuccess: (updated) => {
      prefsEditedRef.current = false;
      setUser(updated);
      queryClient.setQueryData(['studentProfile'], updated);
      queryClient.invalidateQueries({ queryKey: ['studentProfile'] });
      queryClient.invalidateQueries({ queryKey: QK.timetable });
      queryClient.invalidateQueries({ queryKey: QK.timetableInsights });
      queryClient.invalidateQueries({ queryKey: QK.performance });
      toast.success('Study preferences saved! Timetable settings updated.');
      setPrefSaved(true);
      setTimeout(() => setPrefSaved(false), 3000);
    },
    onError: (err: unknown) => {
      const msg = err instanceof Error ? err.message : 'Failed to save study preferences.';
      toast.error(msg);
    },
  });

  const handleSavePreferences = () => {
    if (!invalidPeriod && isPrefDirty) savePreferences();
  };

  const handlePasswordReset = async () => {
    if (!user?.email || pwdResetCooldown > 0) return;
    setPwdResetLoading(true);
    setPwdResetMsg(null);
    try {
      await sendPasswordResetEmail(auth, user.email);
      setPwdResetMsg({ text: `Password reset link sent to ${user.email}. Check your inbox!` });
      setPwdResetCooldown(60);
      toast.success(`Password reset email sent to ${user.email}`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to send reset email.';
      setPwdResetMsg({ text: msg, error: true });
      toast.error(msg);
    } finally {
      setPwdResetLoading(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (deleteConfirmText.trim().toUpperCase() !== 'DELETE') {
      setDeleteError('Please type DELETE to confirm.');
      return;
    }
    setDeleteLoading(true);
    setDeleteError(null);
    try {
      await authApi.deleteAccount();
      await fetch('/api/auth/logout', { method: 'POST' });
      clearAuth();
      queryClient.clear();
      router.push('/login');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to delete account.';
      setDeleteError(msg);
      setDeleteLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
    } catch {
      // ignore
    }
    await fetch('/api/auth/logout', { method: 'POST' });
    clearAuth();
    queryClient.clear();
    router.push('/login');
  };

  return (
    <div className={styles.container}>
      <PageHeader
        title="Settings"
        subtitle="Manage your student account, security, and study preferences."
        breadcrumb={[{ label: 'Dashboard', href: '/dashboard' }, { label: 'Settings' }]}
      />

      {/* Mobile Sticky Section Navigation Strip */}
      <div className={styles.mobileNavStrip} role="tablist" aria-label="Settings sections">
        {SECTIONS.map((sec) => {
          const Icon = sec.icon;
          const isActive = activeSection === sec.id;
          const isSecDirty = (sec.id === 'section-profile' && isDirty) ||
            (sec.id === 'section-study-preferences' && isPrefDirty) ||
            (sec.id === 'section-notifications' && isNotifDirty);

          return (
            <button
              key={sec.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              className={`${styles.mobileNavPill} ${isActive ? styles.mobileNavPillActive : ''}`}
              aria-controls={sec.id}
              onClick={() => selectSection(sec.id)}
            >
              <Icon size={14} aria-hidden="true" />
              <span>{sec.label}</span>
              {isSecDirty && <span className={styles.navDot} title="Unsaved changes" />}
            </button>
          );
        })}
      </div>

      <div className={styles.settingsLayout}>
        {/* Desktop Sticky Left Section Navigation */}
        <nav className={styles.settingsNav} aria-label="Settings navigation">
          {SECTIONS.map((sec) => {
            const Icon = sec.icon;
            const isActive = activeSection === sec.id;
            const isSecDirty = (sec.id === 'section-profile' && isDirty) ||
              (sec.id === 'section-study-preferences' && isPrefDirty) ||
              (sec.id === 'section-notifications' && isNotifDirty);

            return (
              <button
                key={sec.id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                className={`${styles.navItem} ${isActive ? styles.navItemActive : ''}`}
                aria-controls={sec.id}
              onClick={() => selectSection(sec.id)}
                style={sec.isDanger ? { color: '#ef4444' } : undefined}
              >
                <div className={styles.navItemContent}>
                  <Icon size={16} aria-hidden="true" />
                  <span>{sec.label}</span>
                </div>
                {isSecDirty && <span className={styles.navDot} title="Unsaved changes" />}
              </button>
            );
          })}
        </nav>

        {/* Right Settings Content Cards */}
        <div className={styles.cardList}>
          {/* ── A. ACCOUNT PROFILE ── */}
          <div id="section-profile" hidden={activeSection !== 'section-profile'} className={`${styles.card} ${styles.sectionTarget} ${styles.cardDelay0}`}>
            <div className={styles.cardHeader}>
              <div className={`${styles.iconWrap} ${styles.iconPrimary}`}>
                <User size={20} />
              </div>
              <div className={styles.headerTextGroup}>
                <div className={styles.titleWithBadge}>
                  <h3 className={styles.cardTitle}>Student Profile</h3>
                  {isDirty && (
                    <span className={styles.dirtyBadge} data-testid="profile-dirty-badge">
                      • Unsaved changes
                    </span>
                  )}
                </div>
                <p className={styles.cardSubtitle}>{activeUser?.email}</p>
              </div>
            </div>

            {(isSuccess || profileSaved) && (
              <div className={styles.successMsg} role="status">
                ✓ Profile saved successfully!
              </div>
            )}

            {/* Avatar Upload */}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              style={{ display: 'none' }}
              onChange={handleAvatarChange}
              aria-label="Upload profile picture"
            />
            <div className={styles.avatarSection}>
              <div
                className={styles.avatarWrapper}
                onClick={handleAvatarClick}
                role="button"
                tabIndex={0}
                aria-label="Change profile picture"
                onKeyDown={(e) => e.key === 'Enter' && handleAvatarClick()}
              >
                {activeUser?.photoUrl || activeUser?.profilePictureUrl ? (
                  <AvatarImage
                    src={(activeUser.photoUrl || activeUser.profilePictureUrl)!}
                    alt="Profile"
                    width={72}
                    height={72}
                    className={styles.avatarImg}
                    fallback={
                      <div className={styles.avatarFallback}>
                        {(activeUser?.name || 'U').charAt(0).toUpperCase()}
                      </div>
                    }
                  />
                ) : (
                  <div className={styles.avatarFallback}>
                    {(activeUser?.name || 'U').charAt(0).toUpperCase()}
                  </div>
                )}
                <div className={styles.avatarOverlay}>
                  {avatarUploading ? (
                    <span style={{ fontSize: '0.6rem', fontWeight: 700 }}>...</span>
                  ) : (
                    <Camera size={20} />
                  )}
                </div>
              </div>
              <div className={styles.avatarInfo}>
                <p className={styles.avatarInfoTitle}>Profile Photo</p>
                <p className={styles.avatarInfoSubtitle}>
                  {avatarUploading ? 'Uploading...' : 'Click avatar to change · JPG, PNG, WEBP · Max 5MB'}
                </p>
                {avatarProgress > 0 && (
                  <div className={styles.avatarUploadProgress}>
                    <div className={styles.avatarUploadBar} style={{ width: `${avatarProgress}%` }} />
                  </div>
                )}
                {avatarError && <p className={styles.avatarError}>{avatarError}</p>}
              </div>
            </div>

            <form onSubmit={handleSubmit((data) => saveProfile(data))} className={styles.profileFields}>
              <div className={styles.formGroup}>
                <AppInput
                  label="Full Name"
                  placeholder="Your name"
                  error={errors.name?.message}
                  {...register('name')}
                />
              </div>

              {/* College Name */}
              <div className={styles.formGroup}>
                <label className={styles.label}>
                  <Building2 size={14} className="inline mr-1" />College / University
                </label>
                <AppInput
                  placeholder="e.g. Stanford, MIT, National Institute of Technology..."
                  error={errors.collegeName?.message}
                  {...register('collegeName')}
                />
              </div>

              {/* Semester / Year */}
              <div className={styles.formGroup}>
                <label className={styles.label}>
                  <GraduationCap size={14} className="inline mr-1" />Academic Year / Semester
                </label>
                <select {...register('semester')} className={styles.select} data-testid="settings-semester-select">
                  <option value="">Select year / semester...</option>
                  {SEMESTER_OPTIONS.map((s) => (
                    <option key={s.value} value={s.value}>{s.label}</option>
                  ))}
                </select>
              </div>

              {/* Department */}
              <div className={styles.formGroup}>
                <label className={styles.label}>Department / Major</label>
                <select {...register('department')} className={styles.select} data-testid="settings-department-select">
                  <option value="">Select department...</option>
                  {departmentOptions.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>

              {/* Phone */}
              <div className={styles.formGroup}>
                <label className={styles.label}>
                  <Phone size={14} className="inline mr-1" />Phone Number (optional)
                </label>
                <AppInput
                  placeholder="+91 9876543210"
                  error={errors.phoneNumber?.message}
                  data-testid="settings-phone-input"
                  {...register('phoneNumber')}
                />
              </div>

              {activeUser?.isPremium && (
                <div className={styles.premiumBadge}>
                  ⭐ Premium Member
                </div>
              )}

              <div className="pt-4">
                <AppButton
                  type="submit"
                  loading={isPending || isSubmitting}
                  disabled={!isDirty || isPending || isSubmitting}
                  className="w-full"
                >
                  Save Profile
                </AppButton>
              </div>
            </form>
          </div>

          {/* ── B. SECURITY ── */}
          <div id="section-security" hidden={activeSection !== 'section-security'} className={`${styles.card} ${styles.sectionTarget} ${styles.cardDelay1}`}>
            <div className={styles.cardHeader}>
              <div className={`${styles.iconWrap} ${styles.iconPrimary}`}>
                <Shield size={20} />
              </div>
              <div>
                <h3 className={styles.cardTitle}>Security & Access</h3>
                <p className={styles.cardSubtitle}>Manage your login and password</p>
              </div>
            </div>

            {pwdResetMsg && (
              <div className={pwdResetMsg.error ? styles.avatarError : styles.successMsg}>
                {pwdResetMsg.text}
              </div>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div className={styles.toggleRow}>
                <div className={styles.toggleInfo}>
                  <h4 className={styles.toggleTitle}>Account Authentication</h4>
                  <p className={styles.toggleDesc}>Connected as <strong>{user?.email}</strong></p>
                </div>
                <span style={{ fontSize: '0.8125rem', background: 'rgba(2, 132, 199, 0.12)', color: 'var(--color-primary)', padding: '4px 10px', borderRadius: '6px', fontWeight: 600 }}>
                  Active Session
                </span>
              </div>

              <div className={styles.toggleRow}>
                <div className={styles.toggleInfo}>
                  <h4 className={styles.toggleTitle}>Reset Password</h4>
                  <p className={styles.toggleDesc}>Send a secure password reset link to your registered email</p>
                </div>
                <AppButton
                  variant="outline"
                  onClick={handlePasswordReset}
                  loading={pwdResetLoading}
                  disabled={pwdResetCooldown > 0 || pwdResetLoading}
                  id="btn-settings-reset-pwd"
                >
                  <Key size={14} className="mr-1 inline" />
                  {pwdResetCooldown > 0 ? `Resend in ${pwdResetCooldown}s` : 'Send Reset Link'}
                </AppButton>
              </div>
            </div>
          </div>

          {/* ── C. STUDENT STUDY PREFERENCES ── */}
          <div id="section-study-preferences" hidden={activeSection !== 'section-study-preferences'} className={`${styles.card} ${styles.sectionTarget} ${styles.cardDelay2}`}>
            <div className={styles.cardHeader}>
              <div className={`${styles.iconWrap} ${styles.iconWarning}`}>
                <Clock size={20} />
              </div>
              <div className={styles.headerTextGroup}>
                <div className={styles.titleWithBadge}>
                  <h3 className={styles.cardTitle}>Study Planner Preferences</h3>
                  {isPrefDirty && (
                    <span className={styles.dirtyBadge} data-testid="pref-dirty-badge">
                      • Unsaved changes
                    </span>
                  )}
                </div>
                <p className={styles.cardSubtitle}>Tailor automated timetable generation to your schedule</p>
              </div>
            </div>

            {prefSaved && (
              <div className={styles.successMsg} role="status">
                ✓ Study preferences saved!
              </div>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div className={styles.studyInputs}>
                <label className={styles.label} htmlFor="study-start">
                  Start time
                  <input id="study-start" type="time" step={60} required value={studyTime}
                    onChange={(event) => { prefsEditedRef.current = true; setPrefSaved(false); setStudyTime(event.target.value); }}
                    className={styles.select} data-testid="study-time-select" />
                </label>
                <label className={styles.label} htmlFor="study-hours">
                  Hours per day
                  <input id="study-hours" type="number" min="0.5" max="24" step="0.1" required value={studyDuration}
                    onChange={(event) => { prefsEditedRef.current = true; setPrefSaved(false); setStudyDuration(event.target.value); }}
                    className={styles.select} data-testid="study-duration-select" />
                </label>
              </div>

              <div aria-live="polite">
                {!studyTime || invalidDuration ? (
                  <p className={styles.studyPeriodMidnightWarning}>
                    {!studyTime ? 'Pick a start time.' : 'Enter at least 0.5 hours, with up to one decimal place.'}
                  </p>
                ) : (
                  <div className={styles.studyPeriodPreview} data-testid="study-period-preview">
                    <div className={styles.studyPeriodPreviewIcon}>
                      <Clock size={16} aria-hidden="true" />
                    </div>
                    <div>
                      <span className={styles.studyPeriodPreviewLabel}>
                        Daily study window
                      </span>
                      {' '}
                      <strong
                        className={styles.studyPeriodPreviewValue}
                        data-testid="study-period-value"
                      >
                        {period.label}
                      </strong>
                      {period.crossesMidnight && (
                        <p className={styles.studyPeriodMidnightWarning}>
                          Choose an earlier start or a shorter duration to finish by 11:59 PM.
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div className="pt-2">
                <AppButton
                  variant={isPrefDirty ? 'primary' : 'outline'}
                  onClick={handleSavePreferences}
                  loading={isPrefPending}
                  disabled={!isPrefDirty || invalidPeriod || isPrefPending}
                  className="w-full"
                  id="btn-save-study-preferences"
                  data-testid="btn-save-study-preferences"
                >
                  Save Study Preferences
                </AppButton>
              </div>
            </div>
          </div>

          {/* ── D. NOTIFICATIONS ── */}
          <div id="section-notifications" hidden={activeSection !== 'section-notifications'} className={`${styles.card} ${styles.sectionTarget} ${styles.cardDelay2}`}>
            <div className={styles.cardHeader}>
              <div className={`${styles.iconWrap} ${styles.iconNotification}`}>
                <Bell size={20} />
              </div>
              <div className={styles.headerTextGroup}>
                <div className={styles.titleWithBadge}>
                  <h3 className={styles.cardTitle}>Academic Notifications</h3>
                  {isNotifDirty && (
                    <span className={styles.dirtyBadge} data-testid="notif-dirty-badge">
                      • Unsaved changes
                    </span>
                  )}
                </div>
                <p className={styles.cardSubtitle}>Configure reminders and intelligence updates</p>
              </div>
            </div>

            {notifSaved && (
              <div className={styles.successMsg} role="status">
                ✓ Notification preferences saved!
              </div>
            )}

            <div>
              {/* Browser Hardware Permission Banner */}
              <div className={styles.toggleRow}>
                <div className={styles.toggleInfo}>
                  <h4 className={styles.toggleTitle}>Browser Hardware Permission</h4>
                  <p className={styles.toggleDesc}>
                    {browserNotifState === 'granted' && 'System notification permission is active in this browser.'}
                    {browserNotifState === 'denied' && 'System notifications are blocked. Enable permissions via the lock 🔒 icon in your browser address bar.'}
                    {browserNotifState === 'default' && 'Permission has not been requested yet on this browser.'}
                    {browserNotifState === 'unsupported' && 'Notifications are not supported by this browser.'}
                  </p>
                </div>
                <div className={styles.permissionStatusWrap}>
                  {browserNotifState === 'granted' && (
                    <span className={styles.badgeSuccess} data-testid="browser-permission-granted">
                      ✓ Allowed
                    </span>
                  )}
                  {browserNotifState === 'denied' && (
                    <span className={styles.badgeDanger} data-testid="browser-permission-denied">
                      ✕ Blocked
                    </span>
                  )}
                  {browserNotifState === 'default' && (
                    <>
                      <span className={styles.badgeWarning} data-testid="browser-permission-default">
                        Not Set
                      </span>
                      <AppButton
                        size="sm"
                        variant="outline"
                        onClick={handleRequestBrowserPermission}
                        id="btn-request-browser-notif"
                      >
                        Request Permission
                      </AppButton>
                    </>
                  )}
                  {browserNotifState === 'unsupported' && (
                    <span className={styles.badgeMuted} data-testid="browser-permission-unsupported">
                      Unsupported
                    </span>
                  )}
                </div>
              </div>

              <div className={styles.toggleRow}>
                <div className={styles.toggleInfo}>
                  <h4 className={styles.toggleTitle}>Upcoming Exam Reminders</h4>
                  <p className={styles.toggleDesc}>Alerts 24h & 48h before scheduled exams</p>
                </div>
                <label className={styles.switch}>
                  <input
                    type="checkbox"
                    checked={examReminders}
                    onChange={(e) => setExamReminders(e.target.checked)}
                    aria-label="Toggle exam reminders"
                  />
                  <span className={styles.slider}></span>
                </label>
              </div>

              <div className={styles.toggleRow}>
                <div className={styles.toggleInfo}>
                  <h4 className={styles.toggleTitle}>AI Material Processing Alerts</h4>
                  <p className={styles.toggleDesc}>Notify when PDF chapters and topics finish extracting</p>
                </div>
                <label className={styles.switch}>
                  <input
                    type="checkbox"
                    checked={nlpAlerts}
                    onChange={(e) => setNlpAlerts(e.target.checked)}
                    aria-label="Toggle NLP processing alerts"
                  />
                  <span className={styles.slider}></span>
                </label>
              </div>

              <div className={styles.toggleRow}>
                <div className={styles.toggleInfo}>
                  <h4 className={styles.toggleTitle}>Weekly Study Summary Emails</h4>
                  <p className={styles.toggleDesc}>Receive weekly study progress report</p>
                </div>
                <label className={styles.switch}>
                  <input
                    type="checkbox"
                    checked={emailNotifs}
                    onChange={(e) => setEmailNotifs(e.target.checked)}
                    aria-label="Toggle email notifications"
                  />
                  <span className={styles.slider}></span>
                </label>
              </div>

              <div className={styles.toggleRow}>
                <div className={styles.toggleInfo}>
                  <h4 className={styles.toggleTitle}>Push Notifications</h4>
                  <p className={styles.toggleDesc}>Timetable slot notifications on your device</p>
                </div>
                <label className={styles.switch}>
                  <input
                    type="checkbox"
                    checked={pushNotifs}
                    onChange={(e) => setPushNotifs(e.target.checked)}
                    aria-label="Toggle push notifications"
                  />
                  <span className={styles.slider}></span>
                </label>
              </div>

              <div className="pt-4">
                <AppButton
                  variant={isNotifDirty ? 'primary' : 'outline'}
                  onClick={handleSaveNotifications}
                  loading={isNotifPending}
                  disabled={!isNotifDirty || isNotifPending}
                  className="w-full"
                  id="btn-save-notifications"
                  data-testid="btn-save-notifications"
                >
                  Save Notification Preferences
                </AppButton>
              </div>
            </div>
          </div>

          {/* ── E. APPEARANCE & FEEDBACK ── */}
          <div id="section-appearance" hidden={activeSection !== 'section-appearance'} className={`${styles.card} ${styles.sectionTarget} ${styles.cardDelay1}`}>
            <div className={styles.cardHeader}>
              <div className={`${styles.iconWrap} ${styles.iconWarning}`}>
                <Sun size={20} className="dark:hidden" aria-hidden="true" />
                <Moon size={20} className="hidden dark:block" aria-hidden="true" />
              </div>
              <div>
                <h3 className={styles.cardTitle}>Appearance & Feedback</h3>
                <p className={styles.cardSubtitle}>Theme and interface sound, saved on this device</p>
              </div>
            </div>

            <div className={styles.toggleRow}>
              <div className={styles.toggleInfo}>
                <h4 className={styles.toggleTitle}>Theme</h4>
                <p className={styles.toggleDesc}>{THEME_DESCRIPTION[theme]}</p>
              </div>
              <div className={styles.segmented} role="group" aria-label="Theme">
                {THEME_OPTIONS.map(({ value, label, icon: Icon, id }) => (
                  <label
                    key={value}
                    htmlFor={id}
                    className={`${styles.segment} ${theme === value ? styles.segmentActive : ''}`}
                  >
                    <input
                      id={id}
                      type="radio"
                      name="theme"
                      value={value}
                      checked={theme === value}
                      onChange={() => setTheme(value)}
                    />
                    <Icon size={14} aria-hidden="true" />
                    {label}
                  </label>
                ))}
              </div>
            </div>

            <div className={styles.toggleRow}>
              <div className={styles.toggleInfo}>
                <h4 className={styles.toggleTitle}>
                  <Volume2 size={14} className="mr-1 inline" aria-hidden="true" />
                  Sound Feedback
                </h4>
                <p className={styles.toggleDesc}>
                  A short cue when a study session completes, a badge unlocks, or an upload
                  finishes. Nothing plays in a background tab, and never continuously.
                </p>
              </div>
              <label className={styles.switch}>
                <input
                  id="settings-sound-toggle"
                  type="checkbox"
                  checked={soundEnabled}
                  onChange={(e) => setSoundEnabled(e.target.checked)}
                  aria-label="Toggle sound feedback"
                />
                <span className={styles.slider}></span>
              </label>
            </div>
          </div>

          {/* Sign out */}
          <div hidden={activeSection !== 'section-security'} className={`${styles.card} ${styles.cardDelay3}`}>
            <div className={styles.cardRow}>
              <div className={`${styles.cardHeader} ${styles.cardHeaderFlush}`}>
                <div className={`${styles.iconWrap} ${styles.iconPrimary}`}>
                  <LogOut size={20} />
                </div>
                <div>
                  <h3 className={styles.cardTitle}>Sign Out</h3>
                  <p className={styles.cardSubtitle}>Safely log out of your session</p>
                </div>
              </div>
              <AppButton variant="outline" onClick={handleLogout} id="settings-logout">
                Log Out
              </AppButton>
            </div>
          </div>

          {/* ── F. DANGER ZONE ── */}
          <div id="section-danger" hidden={activeSection !== 'section-danger'} className={`${styles.card} ${styles.sectionTarget} ${styles.cardDelay3}`} style={{ borderColor: 'rgba(239, 68, 68, 0.3)', background: 'rgba(239, 68, 68, 0.02)' }}>
            <div className={styles.cardRow}>
              <div className={`${styles.cardHeader} ${styles.cardHeaderFlush}`}>
                <div className={`${styles.iconWrap} ${styles.iconDanger}`}>
                  <AlertTriangle size={20} />
                </div>
                <div>
                  <h3 className={styles.cardTitle} style={{ color: '#ef4444' }}>Danger Zone</h3>
                  <p className={styles.cardSubtitle}>Permanently delete your account and study data</p>
                </div>
              </div>
              <AppButton variant="danger" onClick={() => setShowDeleteModal(true)} id="btn-open-delete-account">
                Delete Account
              </AppButton>
            </div>
          </div>
        </div>
      </div>

      {/* Delete Account Modal */}
      <DeleteAccountDialog
        isOpen={showDeleteModal}
        onClose={() => { setShowDeleteModal(false); setDeleteConfirmText(''); setDeleteError(null); }}
        confirmText={deleteConfirmText}
        onConfirmTextChange={setDeleteConfirmText}
        error={deleteError}
        loading={deleteLoading}
        onConfirm={handleDeleteAccount}
      />
    </div>
  );
}

interface DeleteAccountDialogProps {
  isOpen: boolean;
  onClose: () => void;
  confirmText: string;
  onConfirmTextChange: (value: string) => void;
  error: string | null;
  loading: boolean;
  onConfirm: () => void;
}

/**
 * Its own component so {@link useDialog} can be called unconditionally — the
 * modal used to be inline JSX behind `showDeleteModal &&`, which meant no
 * Escape, no focus trap, no scroll lock, and an excessive z-index. It now behaves like every other dialog.
 */
function DeleteAccountDialog({
  isOpen, onClose, confirmText, onConfirmTextChange, error, loading, onConfirm,
}: DeleteAccountDialogProps) {
  const panelRef = useDialog(isOpen, onClose);
  const titleId = useId();
  // A fixed id, not useId(): there is only ever one of these dialogs, and the
  // e2e suite selects the field by it.
  const confirmId = 'input-delete-confirm';

  if (!isOpen) return null;

  return (
    <div className={styles.modalOverlay} onClick={onClose}>
      <div
        ref={panelRef}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={styles.modalPanel}
        onClick={(e) => e.stopPropagation()}
      >
        <div className={styles.modalTitleRow}>
          <AlertTriangle size={24} aria-hidden="true" />
          <h3 id={titleId} className={styles.modalTitle}>Delete Student Account</h3>
        </div>

        <p className={styles.modalText}>
          This action is <strong>irreversible</strong>. Permanently deleting your account will erase:
        </p>
        <ul className={styles.modalList}>
          <li>Your student profile, preferences, and account credentials</li>
          <li>All uploaded academic study materials &amp; NLP extracted intelligence</li>
          <li>Generated timetables, daily study slots, and evidence submissions</li>
          <li>All subjects, marks, exams, and performance analytics</li>
          <li>Complete AI chat conversation history and collaborative study rooms</li>
        </ul>

        {error && (
          <div className={styles.avatarError} role="alert" style={{ marginBottom: '1rem' }}>
            {error}
          </div>
        )}

        <div style={{ marginBottom: '1.5rem' }}>
          <label htmlFor={confirmId} className={styles.modalConfirmLabel}>
            Type <strong>DELETE</strong> to confirm:
          </label>
          <input
            id={confirmId}
            type="text"
            value={confirmText}
            onChange={(e) => onConfirmTextChange(e.target.value)}
            placeholder="DELETE"
            className={`${styles.input} ${styles.modalDanger}`}
          />
        </div>

        <div className={styles.modalActions}>
          <AppButton variant="outline" onClick={onClose}>
            Cancel
          </AppButton>
          <AppButton
            variant="danger"
            id="btn-confirm-delete-account"
            loading={loading}
            disabled={confirmText.trim().toUpperCase() !== 'DELETE'}
            onClick={onConfirm}
          >
            <Trash2 size={16} className="mr-1 inline" aria-hidden="true" /> Delete Permanently
          </AppButton>
        </div>
      </div>
    </div>
  );
}
