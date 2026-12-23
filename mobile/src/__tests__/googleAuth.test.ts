import {CONFIG} from '@/constants/config';
import {FONTS} from '@/constants/typography';

const mockConfigure = jest.fn();
const mockHasPlayServices = jest.fn();
const mockGoogleSignIn = jest.fn();
const mockGoogleSignOut = jest.fn();
const mockIsCancelledResponse = jest.fn();
const mockIsSuccessResponse = jest.fn();
const mockIsErrorWithCode = jest.fn();

const mockSignInWithCredential = jest.fn();
const mockCredential = jest.fn();
const mockSignOut = jest.fn();
const mockGetIdToken = jest.fn();

jest.mock('@react-native-google-signin/google-signin', () => ({
  GoogleSignin: {
    configure: (...args: any[]) => mockConfigure(...args),
    hasPlayServices: (...args: any[]) => mockHasPlayServices(...args),
    signIn: (...args: any[]) => mockGoogleSignIn(...args),
    signOut: (...args: any[]) => mockGoogleSignOut(...args),
  },
  isCancelledResponse: (res: any) => mockIsCancelledResponse(res),
  isSuccessResponse: (res: any) => mockIsSuccessResponse(res),
  isErrorWithCode: (err: any) => mockIsErrorWithCode(err),
  statusCodes: {
    SIGN_IN_CANCELLED: 'SIGN_IN_CANCELLED',
    IN_PROGRESS: 'IN_PROGRESS',
    PLAY_SERVICES_NOT_AVAILABLE: 'PLAY_SERVICES_NOT_AVAILABLE',
  },
}));

jest.mock('@react-native-firebase/auth', () => {
  const authObj = {currentUser: null as any};
  return {
    __mockAuth: authObj,
    getAuth: () => authObj,
    signInWithEmailAndPassword: jest.fn(),
    createUserWithEmailAndPassword: jest.fn(),
    signInWithCredential: (...args: any[]) => mockSignInWithCredential(...args),
    GoogleAuthProvider: {
      credential: (...args: any[]) => mockCredential(...args),
    },
    signOut: (...args: any[]) => mockSignOut(...args),
    onAuthStateChanged: jest.fn(),
    getIdToken: (...args: any[]) => mockGetIdToken(...args),
  };
});

import {signInWithGoogle, firebaseSignOut} from '@/auth/firebaseAuth';
const firebaseAuthMock = jest.requireMock('@react-native-firebase/auth');

describe('Google Sign-In & Design Token Setup', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    firebaseAuthMock.__mockAuth.currentUser = null;
    mockHasPlayServices.mockResolvedValue(true);
    mockIsErrorWithCode.mockReturnValue(false);
  });

  test('exposes Web Client ID and all 6 bundled static font names', () => {
    expect(CONFIG.FIREBASE.GOOGLE_WEB_CLIENT_ID).toBe(
      '976236671189-930bipb9tea16ig7v44qdqiciv3heu0l.apps.googleusercontent.com',
    );
    expect(FONTS).toEqual({
      REGULAR: 'PlusJakartaSans-Regular',
      MEDIUM: 'PlusJakartaSans-Medium',
      SEMIBOLD: 'PlusJakartaSans-SemiBold',
      BOLD: 'PlusJakartaSans-Bold',
      SERIF: 'InstrumentSerif-Regular',
      SERIF_ITALIC: 'InstrumentSerif-Italic',
    });
  });

  test('signInWithGoogle exchanges Google ID token for Firebase ID token', async () => {
    const response = {type: 'success', data: {idToken: 'google-id-token-123'}};
    mockGoogleSignIn.mockResolvedValue(response);
    mockIsCancelledResponse.mockReturnValue(false);
    mockIsSuccessResponse.mockReturnValue(true);
    mockCredential.mockReturnValue({providerId: 'google.com'});
    mockSignInWithCredential.mockResolvedValue({user: {uid: 'u1'}});
    mockGetIdToken.mockResolvedValue('firebase-jwt-abc');

    const token = await signInWithGoogle();

    expect(mockConfigure).toHaveBeenCalledWith({
      webClientId: CONFIG.FIREBASE.GOOGLE_WEB_CLIENT_ID,
      offlineAccess: false,
    });
    expect(mockHasPlayServices).toHaveBeenCalledWith({
      showPlayServicesUpdateDialog: true,
    });
    expect(mockCredential).toHaveBeenCalledWith('google-id-token-123');
    expect(mockSignInWithCredential).toHaveBeenCalledWith(
      firebaseAuthMock.__mockAuth,
      {
        providerId: 'google.com',
      },
    );
    expect(token).toBe('firebase-jwt-abc');
  });

  test('signInWithGoogle returns null gracefully when cancelled by user', async () => {
    const cancelled = {type: 'cancelled', data: null};
    mockGoogleSignIn.mockResolvedValue(cancelled);
    mockIsCancelledResponse.mockReturnValue(true);

    const token = await signInWithGoogle();

    expect(token).toBeNull();
    expect(mockSignInWithCredential).not.toHaveBeenCalled();
  });

  test('signInWithGoogle returns null when GoogleSignin throws SIGN_IN_CANCELLED', async () => {
    const err = {code: 'SIGN_IN_CANCELLED'};
    mockGoogleSignIn.mockRejectedValue(err);
    mockIsErrorWithCode.mockReturnValue(true);

    const token = await signInWithGoogle();

    expect(token).toBeNull();
  });

  test('signInWithGoogle surfaces clear errors when Play Services unavailable', async () => {
    const err = {code: 'PLAY_SERVICES_NOT_AVAILABLE'};
    mockGoogleSignIn.mockRejectedValue(err);
    mockIsErrorWithCode.mockReturnValue(true);

    await expect(signInWithGoogle()).rejects.toThrow(
      'Google Play Services is unavailable or needs an update.',
    );
  });

  test('firebaseSignOut signs out both Firebase and GoogleSignin', async () => {
    firebaseAuthMock.__mockAuth.currentUser = {uid: 'u1'};
    mockSignOut.mockResolvedValue(undefined);
    mockGoogleSignOut.mockResolvedValue(undefined);

    await firebaseSignOut();

    expect(mockSignOut).toHaveBeenCalledWith(firebaseAuthMock.__mockAuth);
    expect(mockGoogleSignOut).toHaveBeenCalled();
  });
});
