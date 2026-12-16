import { Tabs } from 'expo-router/js-tabs';

import { FoodLensTabBar } from '@/components/navigation/FoodLensTabBar';
import { useCopy } from '@/hooks/use-copy';
import { useColors } from '@/theme/ThemeProvider';

export default function TabsLayout() {
  const t = useCopy();
  const colors = useColors();

  return (
    <Tabs
      tabBar={(props) => <FoodLensTabBar {...props} />}
      backBehavior="history"
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: colors.background },
      }}
    >
      <Tabs.Screen name="index" options={{ title: t('home') }} />
      <Tabs.Screen name="explore" options={{ title: t('explore') }} />
      <Tabs.Screen name="scan" options={{ title: t('scan') }} />
      <Tabs.Screen name="compare" options={{ title: t('compare') }} />
      <Tabs.Screen name="profile" options={{ title: t('profile') }} />
    </Tabs>
  );
}
