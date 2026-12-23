import { redirect } from 'next/navigation';

// Keep older bookmarks working without an extra step after sign-in.
export default function OnboardingPage() {
  redirect('/dashboard');
}
