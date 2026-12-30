import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Alert, AppState, Pressable, StyleSheet, Text, View } from 'react-native';

import {
  changeMemberRole, dissolveFamily, leaveFamily, listFamilyMembers,
  removeFamilyMember, transferFamilyOwnership,
} from '@/services/family';
import { colors, typography } from '@/theme';
import type { FamilyMember, FamilyMembership, MemberRole } from '@/types/family';
import { FamilyCard } from './FamilyPicker';
import { InviteCaregiver } from './Invitations';
import { canManage, canTransfer, roleLabels } from './state';

function Button({ title, onPress, danger = false }: {
  title: string; onPress: () => void; danger?: boolean;
}) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress}
      style={({ pressed }) => [styles.button, danger && styles.remove, pressed && styles.pressed]}>
      <Text style={[styles.label, danger && styles.red]}>{title}</Text>
    </Pressable>
  );
}

function displayName(member: FamilyMember) {
  return member.full_name?.trim() || 'Chưa cập nhật họ tên';
}

export function FamilyOverview({ family, onSwitch }: {
  family: FamilyMembership; onSwitch: () => void;
}) {
  const [members, setMembers] = useState<FamilyMember[]>([]);
  const [showList, setShowList] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const revision = useRef(0);
  const prompting = useRef(false);
  const saving = useRef(false);
  const id = family.family_id;
  const self = members.find(member => member.member_id === family.member_id);

  const refresh = useCallback(async () => {
    if (saving.current) return;
    const request = ++revision.current;
    setLoading(true);
    setError('');
    try {
      const rows = await listFamilyMembers(id);
      if (request === revision.current) setMembers(rows);
    } catch (err) {
      if (request === revision.current) {
        setMembers([]);
        setError(err instanceof Error ? err.message : 'Không tải được danh sách thành viên.');
      }
    } finally {
      if (request === revision.current) setLoading(false);
    }
  }, [id]);

  useFocusEffect(useCallback(() => {
    void refresh();
    const listener = AppState.addEventListener('change', status => {
      if (status === 'active') void refresh();
    });
    return () => {
      revision.current++;
      listener.remove();
    };
  }, [refresh]));

  function navigate(list: boolean) {
    setShowList(list);
    setNotice('');
    void refresh();
  }

  function confirmAction(
    label: string,
    message: string,
    action: () => Promise<void>,
    exit = false,
  ) {
    if (prompting.current || saving.current || loading) return;
    prompting.current = true;
    const version = revision.current;
    const dismiss = () => { prompting.current = false; };
    Alert.alert(label + '?', message, [
      { text: 'Hủy', style: 'cancel', onPress: dismiss },
      {
        text: label,
        style: 'destructive',
        onPress: async () => {
          dismiss();
          if (version !== revision.current || saving.current) return;
          saving.current = true;
          setLoading(true);
          setNotice('');
          let succeeded = false;
          try {
            await action();
            succeeded = true;
          } catch (err) {
            setNotice(err instanceof Error ? err.message : 'Không thể cập nhật gia đình.');
          } finally {
            saving.current = false;
          }
          if (version !== revision.current) return;
          if (succeeded && exit) onSwitch();
          else void refresh();
        },
      },
    ], { cancelable: true, onDismiss: dismiss });
  }

  function confirm(member: FamilyMember, role?: MemberRole) {
    if (!self || !canManage(self, member)) return;
    const name = displayName(member);
    if (role) {
      confirmAction('Đổi vai trò', `Đổi vai trò của ${name} thành ${roleLabels[role]}?`,
        () => changeMemberRole(id, member.member_id, role));
    } else {
      confirmAction('Loại thành viên', `${name} sẽ mất quyền truy cập gia đình ${family.family_name}.`,
        () => removeFamilyMember(id, member.member_id));
    }
  }

  return (
    <View style={styles.page}>
      {!loading && self && <FamilyCard family={{ ...family, role: self.role }} current onPress={onSwitch} />}
      {!!notice && <Text accessibilityRole="alert" style={styles.red}>{notice}</Text>}
      {loading ? (
        <View style={styles.row}>
          <ActivityIndicator color={colors.primary} />
          <Text style={styles.body}>Đang tải thành viên…</Text>
        </View>
      ) : !self ? (
        <>
          <Text accessibilityRole="alert" style={styles.red}>
            {error || 'Bạn không còn quyền truy cập gia đình này.'}
          </Text>
          <Button title="Thử lại" onPress={refresh} />
          <Button title="Chọn gia đình khác" onPress={onSwitch} />
        </>
      ) : showList ? (
        <>
          <Button title="‹  Về tổng quan" onPress={() => navigate(false)} />
          <Text accessibilityRole="header" style={styles.title}>Thành viên ({members.length})</Text>
          {members.map(member => {
            const name = displayName(member);
            const next = member.role === 'caregiver' ? 'elderly' : 'caregiver';
            return (
              <View key={member.member_id} style={styles.card}>
                <View style={styles.row}>
                  <View style={styles.avatar} aria-hidden>
                    <Text style={styles.initial}>{member.full_name?.trim() ? Array.from(name)[0].toUpperCase() : '?'}</Text>
                  </View>
                  <View style={styles.info}>
                    <Text style={styles.name}>{name}{member.member_id === self.member_id ? ' (Bạn)' : ''}</Text>
                    <Text style={styles.body}>{roleLabels[member.role]}</Text>
                  </View>
                </View>
                {canManage(self, member) && (
                  <>
                    <Button title={`Đổi thành ${roleLabels[next]}`} onPress={() => confirm(member, next)} />
                    {canTransfer(self, member) && (
                      <Button title="Chuyển quyền trưởng gia đình" onPress={() => confirmAction(
                        'Chuyển quyền',
                        `${name} sẽ trở thành trưởng gia đình ${family.family_name}. Bạn sẽ là người chăm sóc và không còn quyền quản lý gia đình.`,
                        () => transferFamilyOwnership(id, member.member_id),
                      )} />
                    )}
                    <Button title="Loại thành viên" danger onPress={() => confirm(member)} />
                  </>
                )}
              </View>
            );
          })}
        </>
      ) : (
        <>
          <Text accessibilityRole="header" style={styles.title}>Tổng quan gia đình</Text>
          <View style={styles.card}>
            <View style={styles.row}>
              <Text style={styles.count}>{members.length}</Text>
              <Text style={styles.body}>thành viên</Text>
            </View>
            <Button title={self.role === 'owner' ? 'Quản lý thành viên' : 'Xem thành viên'}
              onPress={() => navigate(true)} />
          </View>
        </>
      )}
      {self?.role === 'owner' && (
        <View style={showList || loading ? styles.hidden : undefined}>
          <InviteCaregiver familyId={id} />
        </View>
      )}
      {!loading && !showList && self && (
        self.role === 'owner' ? (
          <View style={styles.card}>
            <Text style={styles.body}>
              Để rời gia đình, hãy vào Quản lý thành viên và chuyển quyền trưởng gia đình cho một người chăm sóc đang hoạt động.
            </Text>
            <Button title="Giải tán gia đình" danger onPress={() => confirmAction(
              'Giải tán gia đình',
              `Bạn và tất cả thành viên sẽ mất quyền truy cập gia đình ${family.family_name}. Mọi lời mời chưa dùng sẽ mất hiệu lực. Bạn có chắc muốn giải tán?`,
              () => dissolveFamily(id), true,
            )} />
          </View>
        ) : (
          <Button title="Rời gia đình" danger onPress={() => confirmAction(
            'Rời gia đình',
            `Bạn sẽ mất quyền truy cập gia đình ${family.family_name}. Để tham gia lại, bạn cần lời mời mới.`,
            () => leaveFamily(id), true,
          )} />
        )
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { gap: 16 },
  title: { ...typography.title, fontSize: 28, color: colors.heading, marginTop: 8 },
  count: { ...typography.title, color: colors.heading },
  card: { backgroundColor: colors.background, padding: 16, borderRadius: 20, gap: 10,
    borderWidth: 1, borderColor: colors.mint, boxShadow: '0 4px 12px rgba(20,76,59,0.06)' },
  row: { flexDirection: 'row', gap: 12, alignItems: 'center', paddingVertical: 6 },
  avatar: { width: 50, height: 50, borderRadius: 25, backgroundColor: colors.mint,
    justifyContent: 'center', alignItems: 'center' },
  initial: { fontSize: 22, fontWeight: '700', color: colors.heading },
  info: { flex: 1, gap: 3 },
  name: { fontSize: 19, fontWeight: '700', color: colors.heading },
  body: { ...typography.slogan, fontSize: 17, color: colors.text },
  button: { minHeight: 50, justifyContent: 'center', padding: 12, backgroundColor: colors.mint, borderRadius: 15 },
  label: { textAlign: 'center', fontWeight: '600', fontSize: 17, color: colors.heading },
  remove: { backgroundColor: colors.background },
  red: { color: colors.error, fontSize: 16 },
  pressed: { opacity: 0.6 },
  hidden: { display: 'none' },
});
