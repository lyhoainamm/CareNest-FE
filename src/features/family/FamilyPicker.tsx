import { useRef, useState } from 'react';
import { ActivityIndicator, Keyboard, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { createFamily } from '@/services/family';
import { colors, typography } from '@/theme';
import type { FamilyMembership } from '@/types/family';
import { JoinFamily } from './Invitations';
import { roleLabels } from './state';

type Props = {
  families: FamilyMembership[];
  onSelect: (id: string) => void;
  onCreated: () => void;
  onJoined: () => void;
};

export function FamilyCard({ family, onPress, current = false }: {
  family: FamilyMembership;
  onPress: () => void;
  current?: boolean;
}) {
  return (
    <Pressable accessibilityRole="button" accessibilityHint={current ? 'Chuyển gia đình' : 'Mở tổng quan'}
      onPress={onPress} style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
      <View style={styles.initial}>
        <Text style={styles.letter}>{Array.from(family.family_name.trim())[0]?.toUpperCase()}</Text>
      </View>
      <View style={styles.details}>
        <Text style={styles.name}>{family.family_name}</Text>
        <Text style={styles.role}>{roleLabels[family.role]}</Text>
      </View>
      <Text style={styles.arrow} aria-hidden>{current ? '⌄' : '›'}</Text>
    </Pressable>
  );
}

export function FamilyPicker({ families, onSelect, onCreated, onJoined }: Props) {
  const [joining, setJoining] = useState(false);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const submitting = useRef(false);

  if (joining) return <JoinFamily onBack={() => setJoining(false)} onJoined={onJoined} />;

  async function submit() {
    if (submitting.current) return;
    if (!name.trim()) {
      setError('Vui lòng nhập tên gia đình.');
      return;
    }
    Keyboard.dismiss();
    submitting.current = true;
    setSaving(true);
    setError('');
    try {
      await createFamily(name);
      onCreated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tạo gia đình. Vui lòng thử lại.');
    } finally {
      submitting.current = false;
      setSaving(false);
    }
  }

  return (
    <View style={styles.list}>
      <Text accessibilityRole="header" style={styles.heading}>
        {creating ? 'Tạo gia đình' : 'Chọn gia đình'}
      </Text>
      {creating ? (
        <>
          <Text style={styles.help}>Bạn sẽ là trưởng gia đình của nhóm mới.</Text>
          <Text style={styles.label}>Tên gia đình</Text>
          <TextInput accessibilityLabel="Tên gia đình" style={styles.input} autoFocus
            autoCapitalize="words" returnKeyType="done" editable={!saving}
            value={name} onChangeText={value => { setName(value); setError(''); }}
            onSubmitEditing={submit} />
          {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
          <Pressable accessibilityRole="button" disabled={saving} onPress={submit}
            style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
            {saving ? <ActivityIndicator color={colors.background} /> : <Text style={styles.action}>Tạo gia đình</Text>}
          </Pressable>
          <Pressable accessibilityRole="button" disabled={saving} style={styles.cancel}
            onPress={() => { setCreating(false); setName(''); setError(''); }}>
            <Text style={styles.label}>Hủy</Text>
          </Pressable>
        </>
      ) : (
        <>
          <Text style={styles.help}>{families.length
            ? 'Chọn gia đình bạn muốn chăm sóc hôm nay.'
            : 'Bạn chưa có gia đình nào. Hãy tạo gia đình hoặc tham gia bằng mã mời.'}</Text>
          <Pressable accessibilityRole="button" onPress={() => setJoining(true)}
            style={({ pressed }) => [styles.button, styles.join, pressed && styles.pressed]}>
            <Text style={styles.label}>Tham gia gia đình</Text>
          </Pressable>
          {families.map(family => (
            <FamilyCard key={family.family_id} family={family} onPress={() => onSelect(family.family_id)} />
          ))}
          <Pressable accessibilityRole="button" onPress={() => setCreating(true)}
            style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
            <Text style={styles.action}>＋  Tạo gia đình mới</Text>
          </Pressable>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 12 },
  heading: { ...typography.title, fontSize: 32, color: colors.heading },
  help: { ...typography.slogan, fontSize: 17, lineHeight: 25, color: colors.text, marginBottom: 12 },
  card: {
    flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderRadius: 20,
    backgroundColor: colors.background, borderWidth: 1, borderColor: colors.mint,
    boxShadow: '0 4px 12px rgba(20,76,59,0.06)',
  },
  initial: {
    backgroundColor: colors.mint, width: 48, height: 48, borderRadius: 24,
    alignItems: 'center', justifyContent: 'center',
  },
  letter: { color: colors.heading, fontSize: 23, fontWeight: '700' },
  details: { flex: 1, gap: 4 },
  name: { color: colors.heading, fontSize: 19, fontWeight: '700' },
  role: { color: colors.text, fontSize: 16 },
  arrow: { fontSize: 28, color: colors.primary },
  label: { color: colors.heading, fontWeight: '600', fontSize: 17 },
  input: {
    fontSize: 18, borderRadius: 14, padding: 16, minHeight: 56, color: colors.heading,
    backgroundColor: colors.mist, borderWidth: 1, borderColor: colors.primary,
  },
  error: { color: colors.error, fontSize: 16 },
  button: {
    alignItems: 'center', justifyContent: 'center', backgroundColor: colors.heading,
    minHeight: 56, padding: 14, borderRadius: 16, marginTop: 10,
  },
  join: { backgroundColor: colors.mint, marginTop: 0 },
  action: { fontSize: 18, fontWeight: '600', color: colors.background },
  pressed: { opacity: 0.75 },
  cancel: { minHeight: 48, justifyContent: 'center', alignItems: 'center' },
});
