import * as SecureStore from 'expo-secure-store';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { ActivityIndicator, AppState } from 'react-native';

import { authScreen, recoveryKey } from '@/features/auth/auth';
import { supabase } from '@/services/supabase';
import { colors } from '@/theme';

export default function RootLayout() {
  const [screen, setScreen] = useState<ReturnType<typeof authScreen> | null>(supabase ? null : 'login');

  useEffect(() => {
    if (!supabase) return;
    const { auth } = supabase;
    const { data } = auth.onAuthStateChange((event, session) => {
      // Recovery also creates a session. Keep it restricted across restarts and refreshes.
      const recovering = !!session && (event === 'PASSWORD_RECOVERY' ||
        SecureStore.getItem(recoveryKey) === '1');
      setScreen(authScreen(!!session, recovering, session?.user.user_metadata?.full_name));
    });
    const refresh = (state: typeof AppState.currentState) => {
      if (state === 'active') void auth.startAutoRefresh();
      else void auth.stopAutoRefresh();
    };
    refresh(AppState.currentState);
    const listener = AppState.addEventListener('change', refresh);
    return () => {
      listener.remove();
      data.subscription.unsubscribe();
      void auth.stopAutoRefresh();
    };
  }, []);

  if (screen === null) return <ActivityIndicator style={{ flex: 1 }} color={colors.primary} />;

  return (
    <>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Protected guard={screen === 'home'}>
          <Stack.Screen name="index" />
        </Stack.Protected>
        <Stack.Protected guard={screen === 'login'}>
          <Stack.Screen name="login" />
        </Stack.Protected>
        <Stack.Protected guard={screen === 'reset'}>
          <Stack.Screen name="reset" />
        </Stack.Protected>
        <Stack.Protected guard={screen === 'profile'}>
          <Stack.Screen name="complete-profile" />
        </Stack.Protected>
      </Stack>
    </>
  );
}
