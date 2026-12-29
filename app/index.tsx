import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BackendStatus } from '@/components/BackendStatus';
import { supabase } from '@/services/supabase';
import { colors, typography } from '@/theme';

function HomeEmblem() {
  return (
    <View style={styles.emblem} aria-hidden>
      <View style={styles.roof} />
      <View style={styles.house} />
      <View style={[styles.heartHalf, styles.heartLeft]} />
      <View style={[styles.heartHalf, styles.heartRight]} />
    </View>
  );
}

export default function HomeScreen() {
  const [busy, setBusy] = useState(false);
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
        <ScrollView contentContainerStyle={styles.content} bounces={false}>
          <HomeEmblem />
          <Text accessibilityRole="header" style={styles.title} adjustsFontSizeToFit>
            CareNest
          </Text>
          <Text style={styles.slogan} textBreakStrategy="balanced">
            Kết nối yêu thương, chăm sóc mỗi ngày.
          </Text>
          <BackendStatus />
          <Pressable accessibilityRole="button" onPress={logout} disabled={busy} hitSlop={12}>
            <Text style={{ color: colors.heading, fontWeight: '600' }}>
              {busy ? 'Đang đăng xuất…' : 'Đăng xuất'}
            </Text>
          </Pressable>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
    overflow: 'hidden',
  },
  safeArea: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingVertical: 40,
  },
  title: {
    ...typography.title,
    color: colors.heading,
    textAlign: 'center',
    marginTop: 24,
  },
  slogan: {
    ...typography.slogan,
    color: colors.text,
    textAlign: 'center',
    maxWidth: 210,
    marginTop: 10,
  },
  emblem: {
    width: 128,
    height: 128,
    borderRadius: 64,
    backgroundColor: colors.mint,
    alignItems: 'center',
  },
  roof: {
    position: 'absolute',
    top: 35,
    width: 52,
    height: 52,
    borderRadius: 10,
    transform: [{ rotate: '45deg' }],
    backgroundColor: colors.primary,
  },
  house: {
    position: 'absolute',
    top: 56,
    width: 58,
    height: 40,
    borderRadius: 9,
    backgroundColor: colors.primary,
  },
  heartHalf: {
    position: 'absolute',
    top: 55,
    width: 17,
    height: 28,
    borderTopLeftRadius: 9,
    borderTopRightRadius: 9,
    backgroundColor: colors.background,
  },
  heartLeft: {
    left: 51,
    transform: [{ rotate: '-45deg' }],
  },
  heartRight: {
    right: 51,
    transform: [{ rotate: '45deg' }],
  },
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
