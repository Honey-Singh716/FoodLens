import { Redirect } from 'expo-router';

import { useAppStore } from '@/store/use-app-store';

export default function Gate() {
  const ready = useAppStore((state) => state.hydrated);
  const onboardingComplete = useAppStore((state) => state.onboardingComplete);

  if (!ready) {
    return null;
  }
  if (!onboardingComplete) {
    return <Redirect href="/onboarding" />;
  }
  return <Redirect href="/(tabs)" />;
}
