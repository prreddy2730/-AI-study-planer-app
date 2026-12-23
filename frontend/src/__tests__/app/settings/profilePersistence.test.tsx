/* eslint-disable @typescript-eslint/no-explicit-any */
import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { sendPasswordResetEmail, signOut } from 'firebase/auth';
import { useAuthStore } from '@/stores/authStore';
import { authApi } from '@/api/auth.api';
import SettingsPage from '@/app/(dashboard)/settings/page';

const mockPush = jest.fn();

// Mock Next.js router
jest.mock('next/navigation', () => ({
  useRouter: jest.fn(() => ({
    push: mockPush,
    replace: jest.fn(),
    prefetch: jest.fn(),
  })),
  usePathname: jest.fn(() => '/settings'),
}));

// Mock Firebase
jest.mock('firebase/auth', () => ({
  sendPasswordResetEmail: jest.fn(),
  signOut: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('@/lib/firebase', () => ({
  auth: {},
}));

// Mock authApi
jest.mock('@/api/auth.api', () => ({
  authApi: {
    getMe: jest.fn(),
    updateMe: jest.fn(),
    updateNotifications: jest.fn(),
    uploadAvatar: jest.fn(),
    deleteAccount: jest.fn(),
  },
}));

describe('Profile Persistence - Settings Page Tests', () => {
  let queryClient: QueryClient;

  const mockStudent = {
    id: '11111111-2222-3333-4444-555555555555',
    firebaseUid: 'google-uid-12345',
    name: 'Aswin Kumar',
    fullName: 'Aswin Kumar',
    email: 'aswin@example.com',
    collegeName: 'Indian Institute of Technology',
    semester: 5,
    department: 'Computer Science',
    phoneNumber: '+91 9876543210',
    availableHoursPerDay: 3,
    preferredStudyTime: 'EVENING',
    photoUrl: 'https://example.com/avatar.jpg',
    profilePictureUrl: 'https://example.com/avatar.jpg',
    isPremium: false,
    createdAt: '2026-01-01T00:00:00Z',
  };

  beforeEach(() => {
    window.history.replaceState(null, '', '/settings');
    jest.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
      },
    });

    (authApi.getMe as jest.Mock).mockResolvedValue(mockStudent);
    (authApi.updateMe as jest.Mock).mockImplementation(async (payload) => ({
      ...mockStudent,
      ...payload,
    }));

    useAuthStore.setState({
      user: mockStudent as any,
      isAuthenticated: true,
      isPremium: false,
    });
  });

  test('Renders all profile fields pre-populated from user store and backend query', async () => {
    render(
      <QueryClientProvider client={queryClient}>
        <SettingsPage />
      </QueryClientProvider>
    );

    await waitFor(() => {
      expect(screen.getByDisplayValue('Aswin Kumar')).toBeInTheDocument();
      expect(screen.getByDisplayValue('Indian Institute of Technology')).toBeInTheDocument();
      expect(screen.getByDisplayValue('+91 9876543210')).toBeInTheDocument();
    });

    const semesterSelect = screen.getByTestId('settings-semester-select') as HTMLSelectElement;
    expect(semesterSelect.value).toBe('5');

    const departmentSelect = screen.getByTestId('settings-department-select') as HTMLSelectElement;
    expect(departmentSelect.value).toBe('Computer Science');
  });

  test('Submitting form calls authApi.updateMe with all editable fields including phoneNumber and integer semester', async () => {
    render(
      <QueryClientProvider client={queryClient}>
        <SettingsPage />
      </QueryClientProvider>
    );

    const nameInput = await screen.findByDisplayValue('Aswin Kumar');
    const collegeInput = screen.getByDisplayValue('Indian Institute of Technology');
    const phoneInput = screen.getByDisplayValue('+91 9876543210');
    const semesterSelect = screen.getByTestId('settings-semester-select');
    const departmentSelect = screen.getByTestId('settings-department-select');

    fireEvent.change(nameInput, { target: { value: 'Aswin Kumar Updated' } });
    fireEvent.change(collegeInput, { target: { value: 'Stanford University' } });
    fireEvent.change(semesterSelect, { target: { value: '6' } });
    fireEvent.change(departmentSelect, { target: { value: 'Information Technology' } });
    fireEvent.change(phoneInput, { target: { value: '+91 9999988888' } });

    const saveButton = screen.getByRole('button', { name: /save profile/i });
    fireEvent.click(saveButton);

    await waitFor(() => {
      expect(authApi.updateMe).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Aswin Kumar Updated',
          collegeName: 'Stanford University',
          semester: 6,
          department: 'Information Technology',
          phoneNumber: '+91 9999988888',
        })
      );
    });
  });

  test('authStore normalizes both name/fullName and photoUrl/profilePictureUrl', () => {
    const rawStudent = {
      id: 'test-id',
      firebaseUid: 'test-fb-uid',
      fullName: 'Dr. Jane Doe',
      email: 'jane@example.com',
      profilePictureUrl: 'https://example.com/jane.png',
      phoneNumber: '+1 555-1234',
      collegeName: 'Oxford',
      semester: 4,
      department: 'Physics',
    } as any;

    useAuthStore.getState().setUser(rawStudent);
    const user = useAuthStore.getState().user;

    expect(user?.name).toBe('Dr. Jane Doe');
    expect(user?.fullName).toBe('Dr. Jane Doe');
    expect(user?.photoUrl).toBe('https://example.com/jane.png');
    expect(user?.profilePictureUrl).toBe('https://example.com/jane.png');
    expect(user?.phoneNumber).toBe('+1 555-1234');
    expect(user?.collegeName).toBe('Oxford');
    expect(user?.semester).toBe(4);
  });

  test('Surfaces server phone duplicate error under phone input field', async () => {
    const serverErr = new Error('Phone number is already associated with another account');
    (authApi.updateMe as jest.Mock).mockRejectedValueOnce(serverErr);

    render(
      <QueryClientProvider client={queryClient}>
        <SettingsPage />
      </QueryClientProvider>
    );

    const nameInput = await screen.findByDisplayValue('Aswin Kumar');
    fireEvent.change(nameInput, { target: { value: 'Aswin Kumar 2' } });

    const saveButton = screen.getByRole('button', { name: /save profile/i });
    fireEvent.click(saveButton);

    await waitFor(() => {
      expect(screen.getByText(/Phone number is already associated with another account/i)).toBeInTheDocument();
    });
  });

  test('Shows unsaved changes badge on profile change and disables save button when pristine', async () => {
    render(
      <QueryClientProvider client={queryClient}>
        <SettingsPage />
      </QueryClientProvider>
    );

    const saveButton = screen.getByRole('button', { name: /save profile/i });
    expect(saveButton).toBeDisabled();
    expect(screen.queryByTestId('profile-dirty-badge')).not.toBeInTheDocument();

    const nameInput = await screen.findByDisplayValue('Aswin Kumar');
    fireEvent.change(nameInput, { target: { value: 'Aswin Updated' } });

    expect(saveButton).not.toBeDisabled();
    expect(screen.getByTestId('profile-dirty-badge')).toBeInTheDocument();
  });

  test('Handles password reset request with cooldown and feedback', async () => {
    (sendPasswordResetEmail as jest.Mock).mockResolvedValueOnce(undefined);

    render(
      <QueryClientProvider client={queryClient}>
        <SettingsPage />
      </QueryClientProvider>
    );
    fireEvent.click(screen.getByRole('button', { name: 'Security & Access' }));

    const resetBtn = screen.getByRole('button', { name: /send reset link/i });
    fireEvent.click(resetBtn);

    await waitFor(() => {
      expect(sendPasswordResetEmail).toHaveBeenCalledWith(expect.anything(), 'aswin@example.com');
      expect(screen.getByText(/Password reset link sent to aswin@example.com/i)).toBeInTheDocument();
    });
  });

  test('Updates study planner preferences with live calculation, dirty badge, and query invalidation', async () => {
    render(
      <QueryClientProvider client={queryClient}>
        <SettingsPage />
      </QueryClientProvider>
    );
    fireEvent.click(screen.getByRole('button', { name: 'Study Preferences' }));

    await screen.findByDisplayValue('Aswin Kumar');

    const savePrefBtn = screen.getByTestId('btn-save-study-preferences');
    expect(savePrefBtn).toBeDisabled();
    expect(screen.queryByTestId('pref-dirty-badge')).not.toBeInTheDocument();

    const durationSelect = screen.getByTestId('study-duration-select');
    const timeSelect = screen.getByTestId('study-time-select');

    fireEvent.change(durationSelect, { target: { value: '1.5' } });
    fireEvent.change(timeSelect, { target: { value: '23:27' } });

    expect(savePrefBtn).toBeDisabled();
    expect(timeSelect).toHaveAttribute('type', 'time');
    fireEvent.change(timeSelect, { target: { value: '18:37' } });
    expect(screen.getByTestId('pref-dirty-badge')).toBeInTheDocument();
    expect(savePrefBtn).not.toBeDisabled();

    // Verify live preview
    const preview = screen.getByTestId('study-period-value');
    expect(preview).toHaveTextContent(/6:37 PM – 8:07 PM/);

    fireEvent.click(savePrefBtn);

    await waitFor(() => {
      expect(authApi.updateMe).toHaveBeenCalledWith({
        preferredStudyTime: '18:37',
        availableHoursPerDay: 1.5,
      });
      expect(screen.getByText(/Study preferences saved!/i)).toBeInTheDocument();
    });
  });

  test('Handles academic notifications toggle, dirty tracking, and server save', async () => {
    (authApi.updateNotifications as jest.Mock).mockResolvedValueOnce({
      ...mockStudent,
      emailNotifications: false,
      pushNotifications: false,
    });

    render(
      <QueryClientProvider client={queryClient}>
        <SettingsPage />
      </QueryClientProvider>
    );
    fireEvent.click(screen.getByRole('button', { name: 'Notifications' }));

    await screen.findByDisplayValue('Aswin Kumar');

    const saveNotifBtn = screen.getByTestId('btn-save-notifications');
    expect(saveNotifBtn).toBeDisabled();

    const emailToggle = screen.getByLabelText(/toggle email notifications/i);
    fireEvent.click(emailToggle);

    expect(screen.getByTestId('notif-dirty-badge')).toBeInTheDocument();
    expect(saveNotifBtn).not.toBeDisabled();

    fireEvent.click(saveNotifBtn);

    await waitFor(() => {
      expect(authApi.updateNotifications).toHaveBeenCalledWith({
        emailNotifications: false,
        pushNotifications: false,
      });
    });
  });

  test('Handles avatar file selection, validation, and upload', async () => {
    (authApi.uploadAvatar as jest.Mock).mockResolvedValueOnce({
      ...mockStudent,
      photoUrl: 'https://example.com/new-avatar.png',
      profilePictureUrl: 'https://example.com/new-avatar.png',
    });

    render(
      <QueryClientProvider client={queryClient}>
        <SettingsPage />
      </QueryClientProvider>
    );

    await screen.findByDisplayValue('Aswin Kumar');

    const fileInput = screen.getByLabelText(/upload profile picture/i);
    const file = new File(['dummy content'], 'avatar.png', { type: 'image/png' });

    fireEvent.change(fileInput, { target: { files: [file] } });

    await waitFor(() => {
      expect(authApi.uploadAvatar).toHaveBeenCalledWith(file);
    });
  });

  test('Displays browser notification status and requests permission on click', async () => {
    const originalNotification = global.Notification;
    const requestPermissionMock = jest.fn().mockResolvedValue('granted');
    // @ts-expect-error Mocking Notification
    global.Notification = {
      permission: 'default',
      requestPermission: requestPermissionMock,
    };

    render(
      <QueryClientProvider client={queryClient}>
        <SettingsPage />
      </QueryClientProvider>
    );
    fireEvent.click(screen.getByRole('button', { name: 'Notifications' }));

    await screen.findByDisplayValue('Aswin Kumar');

    expect(screen.getByTestId('browser-permission-default')).toBeInTheDocument();
    const reqBtn = screen.getByRole('button', { name: /request permission/i });
    fireEvent.click(reqBtn);

    await waitFor(() => {
      expect(requestPermissionMock).toHaveBeenCalled();
      expect(screen.getByTestId('browser-permission-granted')).toBeInTheDocument();
    });

    global.Notification = originalNotification;
  });

  test('Handles theme selection and sound feedback toggle', async () => {
    render(
      <QueryClientProvider client={queryClient}>
        <SettingsPage />
      </QueryClientProvider>
    );
    fireEvent.click(screen.getByRole('button', { name: 'Appearance' }));

    await screen.findByDisplayValue('Aswin Kumar');

    const darkRadio = screen.getByLabelText('Dark');
    fireEvent.click(darkRadio);
    expect(darkRadio).toBeChecked();

    const soundToggle = screen.getByLabelText(/toggle sound feedback/i);
    fireEvent.click(soundToggle);
  });

  test('Settings opens directly without a welcome tour or replay action', async () => {
    render(
      <QueryClientProvider client={queryClient}>
        <SettingsPage />
      </QueryClientProvider>
    );
    await screen.findByDisplayValue('Aswin Kumar');
    expect(screen.queryByText(/onboarding|replay tour/i)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /save profile/i })).toBeVisible();
  });

  test('Executes user logout session teardown and navigation', async () => {
    (signOut as jest.Mock).mockResolvedValueOnce(undefined);
    global.fetch = jest.fn().mockResolvedValueOnce({ ok: true });

    render(
      <QueryClientProvider client={queryClient}>
        <SettingsPage />
      </QueryClientProvider>
    );
    fireEvent.click(screen.getByRole('button', { name: 'Security & Access' }));

    await screen.findByDisplayValue('Aswin Kumar');

    const logoutBtn = screen.getByRole('button', { name: /log out/i });
    fireEvent.click(logoutBtn);

    await waitFor(() => {
      expect(signOut).toHaveBeenCalled();
      expect(global.fetch).toHaveBeenCalledWith('/api/auth/logout', { method: 'POST' });
      expect(mockPush).toHaveBeenCalledWith('/login');
    });
  });

  test('Danger Zone Delete Account modal requires typing DELETE and executes account deletion', async () => {
    (authApi.deleteAccount as jest.Mock).mockResolvedValueOnce({ success: true });
    global.fetch = jest.fn().mockResolvedValueOnce({ ok: true });

    render(
      <QueryClientProvider client={queryClient}>
        <SettingsPage />
      </QueryClientProvider>
    );
    fireEvent.click(screen.getByRole('button', { name: 'Danger Zone' }));

    const openDeleteBtn = screen.getByRole('button', { name: /delete account/i });
    fireEvent.click(openDeleteBtn);

    expect(screen.getByRole('heading', { name: /delete student account/i })).toBeInTheDocument();
    const confirmBtn = screen.getByRole('button', { name: /delete permanently/i });
    expect(confirmBtn).toBeDisabled();

    const confirmInput = screen.getByPlaceholderText('DELETE');
    fireEvent.change(confirmInput, { target: { value: 'DELETE' } });
    expect(confirmBtn).not.toBeDisabled();

    fireEvent.click(confirmBtn);

    await waitFor(() => {
      expect(authApi.deleteAccount).toHaveBeenCalled();
      expect(global.fetch).toHaveBeenCalledWith('/api/auth/logout', { method: 'POST' });
      expect(mockPush).toHaveBeenCalledWith('/login');
    });
  });

  test('Renders Settings Control Center navigation rail and allows section jumping', async () => {


    render(
      <QueryClientProvider client={queryClient}>
        <SettingsPage />
      </QueryClientProvider>
    );

    await screen.findByDisplayValue('Aswin Kumar');

    // Verify desktop navigation rail links exist
    const nav = screen.getByRole('navigation', { name: /settings navigation/i });
    expect(nav).toBeInTheDocument();

    const studyPrefNavLink = screen.getAllByRole('button', { name: /study preferences/i })[0];
    fireEvent.click(studyPrefNavLink);

    expect(screen.getByTestId('study-duration-select')).toBeVisible();
    expect(screen.getByDisplayValue('Aswin Kumar')).not.toBeVisible();
    expect(window.location.hash).toBe('#section-study-preferences');
  });
});
