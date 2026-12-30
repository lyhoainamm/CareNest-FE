import { useEffect, useReducer, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FamilyOverview } from '@/features/family/FamilyOverview';
import { FamilyPicker } from '@/features/family/FamilyPicker';
import { familyReducer, initialState } from '@/features/family/state';
import { listMyFamilies } from '@/services/family';
import { supabase } from '@/services/supabase';
import { colors, typography } from '@/theme';

export default function HomeScreen() {
  const [busy, setBusy] = useState(false);
  // The protected route unmounts on sign-out. Selection never leaves this session.
  const [state, dispatch] = useReducer(familyReducer, initialState);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (state.screen !== 'loading') return;
    let active = true;
    listMyFamilies().then(
      families => { if (active) dispatch({ type: 'loaded', families }); },
      error => {
        if (active) dispatch({
          type: 'failed',
          message: error instanceof Error ? error.message : 'Không thể tải danh sách gia đình.',
        });
      },
    );
    return () => { active = false; };
  }, [state.screen]);

  function reload() {
    dispatch({ type: 'reload' });
  }

  async function logout() {
    if (!supabase || busy) return;
    setBusy(true);
    try {
      const { error } = await supabase.auth.signOut({ scope: 'local' });
      if (error) throw error;
    } catch {
      Alert.alert('Không thể đăng xuất', 'Kiểm tra kết nối và thử lại.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <View style={styles.screen}>
      <View style={[styles.hill, styles.farHill]} />
      <View style={[styles.hill, styles.nearHill]} />
      <SafeAreaView style={styles.safeArea}>
        <KeyboardAvoidingView style={styles.safeArea} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag" automaticallyAdjustKeyboardInsets={false}>
            <View style={styles.bar}>
              <Text style={styles.brand}>CareNest</Text>
              <Pressable accessibilityRole="button" onPress={logout} disabled={busy} style={styles.logout}>
                <Text style={styles.link}>{busy ? 'Đang đăng xuất…' : 'Đăng xuất'}</Text>
              </Pressable>
            </View>
            {state.screen === 'loading' && (
              <View style={styles.center}>
                <ActivityIndicator size="large" color={colors.primary} />
                <Text style={styles.loading}>Đang tải gia đình…</Text>
              </View>
            )}
            {state.screen === 'error' && (
              <View style={styles.center}>
                <Text accessibilityRole="alert" style={styles.error}>
                  {notice ? notice + ' ' : ''}{state.message}
                </Text>
                <Pressable accessibilityRole="button" onPress={reload} style={styles.retry}>
                  <Text style={styles.link}>Thử lại</Text>
                </Pressable>
              </View>
            )}
            {state.screen === 'choose' && !!notice && <Text style={styles.link}>{notice}</Text>}
            {state.screen === 'choose' && (
              <FamilyPicker families={state.families}
                onSelect={id => { setNotice(''); dispatch({ type: 'select', id }); }}
                onCreated={() => { setNotice('Đã tạo gia đình.'); reload(); }}
                onJoined={() => { setNotice('Đã tham gia gia đình.'); reload(); }} />
            )}
            {state.screen === 'overview' && (
              <FamilyOverview family={state.family} onSwitch={reload} />
            )}
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  loading: { ...typography.slogan, color: colors.text, marginTop: 10 },
  screen: {
    flex: 1,
    backgroundColor: colors.background,
    overflow: 'hidden',
  },
  safeArea: {
    flex: 1,
  },
  content: {
    flexGrow: 1, width: '100%', maxWidth: 520, alignSelf: 'center',
    paddingHorizontal: 22, paddingTop: 10, paddingBottom: 40,
  },
  bar: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    flexWrap: 'wrap', marginBottom: 28,
  },
  brand: { ...typography.title, fontSize: 25, color: colors.heading },
  logout: { minHeight: 48, justifyContent: 'center' },
  link: { fontSize: 16, fontWeight: '600', color: colors.heading },
  center: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 30 },
  error: { fontSize: 17, textAlign: 'center', color: colors.error },
  retry: { marginTop: 20, paddingVertical: 16, paddingHorizontal: 32, borderRadius: 16, backgroundColor: colors.mint },
  hill: {
    position: 'absolute',
    width: '165%',
    height: '38%',
    borderRadius: '50%',
  },
  farHill: {
    bottom: '-24%',
    right: '-75%',
    backgroundColor: colors.mist,
  },
  nearHill: {
    bottom: '-28%',
    left: '-70%',
    backgroundColor: colors.mint,
  },
});
