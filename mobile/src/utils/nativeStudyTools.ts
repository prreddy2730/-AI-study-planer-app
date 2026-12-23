import {NativeModules, PermissionsAndroid, Platform, Alert} from 'react-native';

interface StudyPlannerNativeInterface {
  speakText?: (text: string) => Promise<boolean>;
  stopSpeaking?: () => Promise<boolean>;
  startVoiceRecognition?: () => Promise<string>;
  startAmbientSound?: (preset: string, volume: number) => Promise<boolean>;
  setAmbientVolume?: (volume: number) => void;
  stopAmbientSound?: () => Promise<boolean>;
  showStudyReminder?: (title: string, body: string) => Promise<boolean>;
  scheduleStudyReminder?: (
    reminderId: string,
    title: string,
    body: string,
    triggerAtMillis: number,
  ) => Promise<boolean>;
  cancelStudyReminder?: (reminderId: string) => Promise<boolean>;
  openVideoCallRoom?: (
    callUrl: string,
    cookieOrigin: string,
    jwtToken: string,
    roomTitle: string,
  ) => Promise<boolean>;
}

const nativeMod: StudyPlannerNativeInterface | undefined = NativeModules?.StudyPlannerNative;

export type MobileSoundscapePreset =
  | 'off'
  | 'brown_noise'
  | 'rain_focus'
  | 'binaural_40hz'
  | 'quiet_library';

export const MOBILE_SOUNDSCAPES: Array<{
  id: MobileSoundscapePreset;
  label: string;
  subtitle: string;
}> = [
  {id: 'brown_noise', label: 'Brown Noise', subtitle: 'Warm deep low-frequency focus blanket'},
  {id: 'rain_focus', label: 'Rain Focus', subtitle: 'Soft rainfall acoustics for concentration'},
  {id: 'binaural_40hz', label: '40Hz Focus', subtitle: 'Gentle gamma carrier modulation'},
  {id: 'quiet_library', label: 'Library Hush', subtitle: 'Ultra-soft room ambience'},
];

export async function speakExplanation(text: string): Promise<void> {
  const clean = text.replace(/[#*`>_~]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!clean) return;
  if (Platform.OS === 'android' && nativeMod?.speakText) {
    await nativeMod.speakText(clean);
  }
}

export async function stopSpeaking(): Promise<void> {
  if (Platform.OS === 'android' && nativeMod?.stopSpeaking) {
    await nativeMod.stopSpeaking();
  }
}

export async function recognizeVoicePrompt(): Promise<string> {
  if (Platform.OS === 'android' && nativeMod?.startVoiceRecognition) {
    return nativeMod.startVoiceRecognition();
  }
  Alert.alert('Voice Q&A', 'Voice recognition is available on Android devices with Google Speech services.');
  return '';
}

export async function startMobileSoundscape(preset: MobileSoundscapePreset, volume: number): Promise<void> {
  if (Platform.OS === 'android' && nativeMod?.startAmbientSound) {
    await nativeMod.startAmbientSound(preset, volume);
  }
}

export function setMobileSoundscapeVolume(volume: number): void {
  if (Platform.OS === 'android' && nativeMod?.setAmbientVolume) {
    nativeMod.setAmbientVolume(volume);
  }
}

export async function stopMobileSoundscape(): Promise<void> {
  if (Platform.OS === 'android' && nativeMod?.stopAmbientSound) {
    await nativeMod.stopAmbientSound();
  }
}

export async function ensureNotificationPermission(): Promise<boolean> {
  if (Platform.OS !== 'android') return true;
  if (Number(Platform.Version) < 33) return true;
  const permission = PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS;
  if (!permission) return true;
  const already = await PermissionsAndroid.check(permission);
  if (already) return true;
  const status = await PermissionsAndroid.request(permission, {
    title: 'Allow Study Reminder Alerts',
    message: 'AI Study Planner uses notifications to alert you before study sessions and exams.',
    buttonPositive: 'Allow',
    buttonNegative: 'Not now',
  });
  return status === PermissionsAndroid.RESULTS.GRANTED;
}

export async function triggerPhoneStudyNotification(title: string, body: string): Promise<boolean> {
  if (Platform.OS === 'android' && nativeMod?.showStudyReminder) {
    await ensureNotificationPermission();
    return nativeMod.showStudyReminder(title, body);
  }
  Alert.alert(title, body);
  return true;
}

export async function schedulePhoneStudyReminder(
  reminderId: string,
  title: string,
  body: string,
  triggerAtMillis: number,
): Promise<boolean> {
  if (Platform.OS === 'android') {
    const granted = await ensureNotificationPermission();
    if (!granted) return false;
    if (nativeMod?.scheduleStudyReminder) {
      return nativeMod.scheduleStudyReminder(reminderId, title, body, triggerAtMillis);
    }
    if (nativeMod?.showStudyReminder) {
      return nativeMod.showStudyReminder(title, body);
    }
  }
  return true;
}

export async function cancelPhoneStudyReminder(reminderId: string): Promise<void> {
  if (Platform.OS === 'android' && nativeMod?.cancelStudyReminder) {
    await nativeMod.cancelStudyReminder(reminderId);
  }
}

export async function openMobileVideoCallRoom(
  roomCode: string,
  jwtToken: string | null | undefined,
  roomTitle: string,
): Promise<boolean> {
  const token = (jwtToken || '').trim();
  const origin = 'http://localhost:3000';
  const callUrl = `${origin}/room-call/${encodeURIComponent(roomCode)}${
    token ? `#token=${encodeURIComponent(token)}` : ''
  }`;
  if (Platform.OS === 'android' && nativeMod?.openVideoCallRoom) {
    return nativeMod.openVideoCallRoom(callUrl, origin, token, roomTitle);
  }
  return false;
}
