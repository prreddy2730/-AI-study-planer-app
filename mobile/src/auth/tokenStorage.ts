import EncryptedStorage from 'react-native-encrypted-storage';
import type {StudentResponse} from '@/types/student.types';

/**
 * Secure storage for the backend JWT and cached student profile.
 *
 * Uses react-native-encrypted-storage which is backed by:
 *   Android: EncryptedSharedPreferences -> Android Keystore
 *
 * The backend JWT MUST NEVER be stored in plain AsyncStorage.
 */

const JWT_KEY = 'backend_jwt';
const STUDENT_KEY = 'cached_student_profile';

/**
 * Persist the backend JWT securely.
 */
export async function saveJwt(token: string): Promise<void> {
  await EncryptedStorage.setItem(JWT_KEY, token);
}

/**
 * Retrieve the backend JWT.
 * Returns null if not found or storage read fails.
 */
export async function getJwt(): Promise<string | null> {
  try {
    const token = await EncryptedStorage.getItem(JWT_KEY);
    return token ?? null;
  } catch {
    return null;
  }
}

/**
 * Persist the student profile alongside the JWT for instant app resume.
 */
export async function saveStoredStudent(
  student: StudentResponse,
): Promise<void> {
  try {
    await EncryptedStorage.setItem(STUDENT_KEY, JSON.stringify(student));
  } catch {
    // Non-fatal cache write error
  }
}

/**
 * Retrieve the cached student profile.
 */
export async function getStoredStudent(): Promise<StudentResponse | null> {
  try {
    const raw = await EncryptedStorage.getItem(STUDENT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || !parsed.id) return null;
    return parsed as StudentResponse;
  } catch {
    return null;
  }
}

/**
 * Persist both JWT and student profile together.
 */
export async function saveSessionData(
  token: string,
  student: StudentResponse,
): Promise<void> {
  await saveJwt(token);
  await saveStoredStudent(student);
}

/**
 * Read cached {token, student} session from EncryptedStorage.
 */
export async function getStoredSession(): Promise<{
  token: string;
  student: StudentResponse;
} | null> {
  const [token, student] = await Promise.all([getJwt(), getStoredStudent()]);
  if (!token || !student) return null;
  return {token, student};
}

/**
 * Delete the stored backend JWT (used on logout).
 */
export async function clearJwt(): Promise<void> {
  try {
    await EncryptedStorage.removeItem(JWT_KEY);
  } catch {
    // Silently ignore — clearing on logout should not throw
  }
}

/**
 * Delete both stored JWT and cached student profile.
 */
export async function clearSessionData(): Promise<void> {
  await clearJwt();
  try {
    await EncryptedStorage.removeItem(STUDENT_KEY);
  } catch {
    // Silently ignore
  }
}
