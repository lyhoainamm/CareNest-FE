import { CameraView, scanFromURLAsync, useCameraPermissions } from 'expo-camera';
import * as Clipboard from 'expo-clipboard';
import * as ImagePicker from 'expo-image-picker';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator, Alert, Keyboard, Linking, Pressable, StyleSheet, Text, TextInput, View,
} from 'react-native';
import QRCode from 'react-native-qrcode-svg';

import { acceptInvitation, inviteCaregiver, previewInvitation, revokeInvitation } from '@/services/family';
import { colors, typography } from '@/theme';
import type { FamilyInvitation, InvitationPreview } from '@/types/family';
import { roleLabels } from './state';

function Action({ label, onPress, secondary, disabled = false }: {
  label: string;
  onPress: () => void;
  secondary?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress}
      style={({ pressed }) => [styles.button, secondary && styles.light, (pressed || disabled) && styles.dim]}>
      <Text style={[styles.label, secondary && styles.dark]}>{label}</Text>
    </Pressable>
  );
}

function useRequest() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const pending = useRef(false);

  async function run(task: () => Promise<void>, fallback?: string) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError('');
    Keyboard.dismiss();
    try {
      await task();
    } catch (err) {
      setError(fallback ?? (err instanceof Error ? err.message : 'Vui lòng thử lại.'));
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  return { busy, error, setError, run };
}

export function InviteCaregiver({ familyId }: { familyId: string }) {
  const [invite, setInvite] = useState<FamilyInvitation | null>(null);
  const [notice, setNotice] = useState('');
  const { busy, error, run } = useRequest();

  useEffect(() => {
    if (!invite) return;
    const timer = setTimeout(() => {
      setInvite(null);
      setNotice('Lời mời đã hết hạn.');
    }, Math.max(0, Date.parse(invite.expires_at) - Date.now()));
    return () => clearTimeout(timer);
  }, [invite]);

  function create() {
    void run(async () => {
      setNotice('');
      setInvite(await inviteCaregiver(familyId));
    });
  }

  function revoke(id: string) {
    Alert.alert('Thu hồi lời mời?', 'Cả mã số và QR sẽ không dùng được nữa.', [
      { text: 'Hủy', style: 'cancel' },
      { text: 'Thu hồi', style: 'destructive', onPress: () => run(async () => {
        setNotice('');
        await revokeInvitation(familyId, id);
        setInvite(null);
        setNotice('Đã thu hồi lời mời.');
      }) },
    ]);
  }

  return (
    <View style={styles.panel}>
      {!invite ? (
        <Action label="Mời người chăm sóc" disabled={busy} onPress={create} />
      ) : (
        <>
          <Text style={styles.heading}>Mời người chăm sóc</Text>
          <Text style={styles.hint}>Chỉ chia sẻ mã này với người bạn muốn mời.</Text>
          <View style={styles.qr}>
            <QRCode value={invite.code} size={168} quietZone={24} color={colors.heading} />
          </View>
          <Text style={styles.code}>{invite.code}</Text>
          <Text style={styles.hint}>Hết hạn lúc {new Date(invite.expires_at).toLocaleString('vi-VN')}</Text>
          <Action label="Sao chép mã" disabled={busy} onPress={() => run(async () => {
            if (!await Clipboard.setStringAsync(invite.code)) throw new Error();
            setNotice('Đã sao chép mã.');
          }, 'Không thể sao chép mã.')} />
          <Action label="Thu hồi lời mời" secondary disabled={busy}
            onPress={() => revoke(invite.invitation_id)} />
        </>
      )}
      {busy && <ActivityIndicator color={colors.primary} />}
      {!!notice && !error && <Text style={styles.hint}>{notice}</Text>}
      {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
    </View>
  );
}

export function JoinFamily({ onBack, onJoined }: { onBack: () => void; onJoined: () => void }) {
  const [code, setCode] = useState('');
  const [preview, setPreview] = useState<InvitationPreview | null>(null);
  const [scanning, setScanning] = useState(false);
  const [permission, requestPermission] = useCameraPermissions();
  const scanned = useRef(false);
  const { busy, error, setError, run } = useRequest();

  function readQr(value: string) {
    setScanning(false);
    const digits = value.trim();
    if (!/^\d{6}$/.test(digits)) {
      setCode('');
      setError('Không tìm thấy mã QR lời mời gồm 6 chữ số.');
      return;
    }
    setError('');
    setCode(digits);
  }

  function camera() {
    void run(async () => {
      const access = permission?.granted ? permission : await requestPermission();
      if (!access.granted) {
        setError('Hãy cấp quyền camera trong Cài đặt hoặc nhập mã bằng tay.');
        return;
      }
      scanned.current = false;
      setScanning(true);
    }, 'Không thể mở camera. Hãy kiểm tra quyền truy cập.');
  }

  function photo() {
    void run(async () => {
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'] });
      if (result.canceled) return;
      const codes = await scanFromURLAsync(result.assets[0].uri, ['qr']);
      readQr(codes.find(item => /^\d{6}$/.test(item.data.trim()))?.data ?? '');
    }, 'Không đọc được ảnh. Hãy kiểm tra quyền truy cập hoặc chọn ảnh QR rõ hơn.');
  }

  function check() {
    if (!/^\d{6}$/.test(code)) {
      setError('Vui lòng nhập đủ 6 chữ số.');
      return;
    }
    void run(async () => setPreview(await previewInvitation(code)));
  }

  return (
    <View style={styles.panel}>
      <Text accessibilityRole="header" style={styles.heading}>Tham gia gia đình</Text>
      {preview ? (
        <>
          <View style={styles.preview}>
            <Text style={styles.name}>{preview.family_name}</Text>
            <Text style={styles.hint}>Vai trò của bạn: {roleLabels[preview.role]}</Text>
          </View>
          <Action label="Xác nhận tham gia" disabled={busy} onPress={() => run(async () => {
            await acceptInvitation(code);
            onJoined();
          })} />
          <Action label="Nhập mã khác" secondary disabled={busy} onPress={() => {
            setCode(''); setPreview(null); setError('');
          }} />
        </>
      ) : scanning ? (
        <>
          <Text style={styles.hint}>Đưa mã QR lời mời vào khung hình.</Text>
          <CameraView style={styles.camera} barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
            onMountError={() => { setScanning(false); setError('Không thể khởi động camera.'); }}
            onBarcodeScanned={({ data }) => {
              if (scanned.current) return;
              scanned.current = true;
              readQr(data);
            }} />
          <Action label="Dừng quét" secondary onPress={() => { scanned.current = true; setScanning(false); }} />
        </>
      ) : (
        <>
          <Text style={styles.hint}>Nhập mã mời 6 chữ số hoặc dùng mã QR.</Text>
          <TextInput style={[styles.code, styles.input]} accessibilityLabel="Mã mời"
            keyboardType="number-pad" value={code} editable={!busy} maxLength={6}
            onChangeText={text => { setCode(text.replace(/\D/g, '')); setError(''); }}
            onSubmitEditing={check} />
          <Action label="Xem trước" disabled={busy} onPress={check} />
          <Action label="Quét mã QR" secondary disabled={busy} onPress={camera} />
          {permission && !permission.granted && !permission.canAskAgain && (
            <Action label="Mở Cài đặt" secondary onPress={() => Linking.openSettings().catch(() => setError('Không thể mở Cài đặt.'))} />
          )}
          <Action label="Chọn ảnh QR" secondary disabled={busy} onPress={photo} />
        </>
      )}
      {busy && <ActivityIndicator color={colors.primary} />}
      {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
      <Action label="Quay lại danh sách" secondary disabled={busy} onPress={onBack} />
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { gap: 12, marginTop: 16 },
  heading: { ...typography.title, fontSize: 27, color: colors.heading, textAlign: 'center' },
  hint: { ...typography.slogan, fontSize: 16, lineHeight: 23, color: colors.text, textAlign: 'center' },
  error: { color: colors.error, fontSize: 16, textAlign: 'center' },
  button: { minHeight: 54, padding: 14, borderRadius: 16, justifyContent: 'center', backgroundColor: colors.heading },
  light: { backgroundColor: colors.mint },
  label: { color: colors.background, fontSize: 17, fontWeight: '600', textAlign: 'center' },
  dark: { color: colors.heading },
  dim: { opacity: 0.55 },
  qr: { alignSelf: 'center', borderRadius: 18, overflow: 'hidden' },
  code: { fontSize: 32, letterSpacing: 5, fontWeight: '700', textAlign: 'center', color: colors.heading },
  input: { borderRadius: 16, backgroundColor: colors.mist, borderWidth: 1, borderColor: colors.primary, padding: 14 },
  camera: { height: 300, borderRadius: 18, overflow: 'hidden' },
  preview: { backgroundColor: colors.mist, padding: 20, borderRadius: 20, gap: 8 },
  name: { fontSize: 23, fontWeight: '700', color: colors.heading, textAlign: 'center' },
});
