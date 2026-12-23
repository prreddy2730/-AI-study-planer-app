import {
  getAuth,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithCredential,
  GoogleAuthProvider,
  signOut,
  onAuthStateChanged,
  getIdToken,
  sendPasswordResetEmail,
  deleteUser,
  FirebaseAuthTypes,
} from '@react-native-firebase/auth';
import {
  GoogleSignin,
  isCancelledResponse,
  isErrorWithCode,
  isSuccessResponse,
  statusCodes,
} from '@react-native-google-signin/google-signin';
import {CONFIG} from '@/constants/config';

/**
 * Firebase Auth helpers for the mobile app.
 * Uses @react-native-firebase/auth modular SDK.
 * The Firebase project is: study-planner-5c075
 */

const auth = getAuth();
let googleConfigured = false;

function ensureGoogleConfigured() {
  if (!googleConfigured) {
    GoogleSignin.configure({
      webClientId: CONFIG.FIREBASE.GOOGLE_WEB_CLIENT_ID,
      offlineAccess: false,
    });
    googleConfigured = true;
  }
}

/**
 * Sign in with Google via native Google Sign-In + Firebase credential exchange.
 * Returns the Firebase ID token on success, or null if the user cancelled.
 */
export async function signInWithGoogle(): Promise<string | null> {
  ensureGoogleConfigured();
  await GoogleSignin.hasPlayServices({showPlayServicesUpdateDialog: true});
  try {
    const response = await GoogleSignin.signIn();
    if (isCancelledResponse(response)) {
      return null;
    }
    if (!isSuccessResponse(response)) {
      throw new Error('Google Sign-In did not return a user credential.');
    }
    const idToken = response.data.idToken;
    if (!idToken) {
      throw new Error('Google Sign-In did not return an ID token.');
    }
    const credential = GoogleAuthProvider.credential(idToken);
    const userCredential = await signInWithCredential(auth, credential);
    return await getIdToken(userCredential.user);
  } catch (error) {
    if (isErrorWithCode(error)) {
      if (error.code === statusCodes.SIGN_IN_CANCELLED) {
        return null;
      }
      if (error.code === statusCodes.IN_PROGRESS) {
        throw new Error('Google Sign-In is already in progress.');
      }
      if (error.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
        throw new Error('Google Play Services is unavailable or needs an update.');
      }
    }
    throw error;
  }
}

/**
 * Quietly attempt to restore a previous Google Sign-In session when Firebase's
 * currentUser is momentarily unavailable or needs re-binding after process kill.
 * Returns a Firebase ID token or null without prompting UI.
 */
export async function restoreGoogleSessionQuietly(): Promise<string | null> {
  try {
    ensureGoogleConfigured();
    const hasPrev = await GoogleSignin.hasPreviousSignIn();
    if (!hasPrev) return null;
    const response = await GoogleSignin.signInSilently();
    const idToken =
      (response as any)?.data?.idToken ?? (response as any)?.idToken ?? null;
    if (!idToken) return null;
    const credential = GoogleAuthProvider.credential(idToken);
    const userCredential = await signInWithCredential(auth, credential);
    return await getIdToken(userCredential.user, true);
  } catch {
    return null;
  }
}

/**
 * Sign in with email and password.
 * Returns the Firebase ID token on success.
 */
export async function signInWithEmail(
  email: string,
  password: string,
): Promise<string> {
  const cleanEmail = email.trim().toLowerCase();
  const credential = await signInWithEmailAndPassword(auth, cleanEmail, password);
  const idToken = await getIdToken(credential.user);
  return idToken;
}

/**
 * Register a new user with email and password.
 * Returns the Firebase ID token on success.
 */
export async function registerWithEmail(
  email: string,
  password: string,
): Promise<string> {
  const cleanEmail = email.trim().toLowerCase();
  const credential = await createUserWithEmailAndPassword(
    auth,
    cleanEmail,
    password,
  );
  const idToken = await getIdToken(credential.user);
  return idToken;
}

/**
 * Get the current Firebase user's fresh ID token.
 * Pass forceRefresh=true to bypass the 1-hour Firebase cache.
 * Returns null if no user is signed in.
 */
export async function getCurrentIdToken(
  forceRefresh = false,
): Promise<string | null> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    return null;
  }
  try {
    return await getIdToken(currentUser, forceRefresh);
  } catch {
    return null;
  }
}

export async function firebaseSignOut(): Promise<void> {
  try {
    if (auth.currentUser) {
      await signOut(auth);
    }
  } catch {
    // Silently ignore if already signed out
  }
  try {
    ensureGoogleConfigured();
    await GoogleSignin.signOut();
  } catch {
    // Silently ignore if user did not sign in with Google
  }
}

/**
 * Subscribe to Firebase auth state changes.
 * Returns an unsubscribe function.
 */
export function onFirebaseAuthStateChanged(
  callback: (user: FirebaseAuthTypes.User | null) => void,
): () => void {
  return onAuthStateChanged(auth, callback);
}

/**
 * Send a Firebase password-reset email for email/password accounts.
 */
export async function sendPasswordReset(email: string): Promise<void> {
  const cleanEmail = email.trim().toLowerCase();
  await sendPasswordResetEmail(auth, cleanEmail);
}

/**
 * Delete the currently signed-in Firebase user after backend data deletion.
 */
export async function deleteCurrentFirebaseUser(): Promise<void> {
  if (auth.currentUser) {
    await deleteUser(auth.currentUser);
  }
}

/**
 * Get current Firebase user (synchronous).
 */
export function getCurrentFirebaseUser(): FirebaseAuthTypes.User | null {
  return auth.currentUser;
}
