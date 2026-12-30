import * as SecureStore from 'expo-secure-store';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator, Keyboard, KeyboardAvoidingView, Platform, Pressable,
  ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { supabase } from '@/services/supabase';
import { colors, typography } from '@/theme';
import { errorMessage, type Flow, type Mode, nameMetadata, parseOtp, recoveryKey, resendOtp, secondsLeft, validate, verifyCode } from './auth';

const titles = {
  login: 'Đăng nhập',
  signup: 'Tạo tài khoản',
  forgot: 'Quên mật khẩu',
  reset: 'Đặt lại mật khẩu',
  profile: 'Bổ sung họ tên',
};

export function AuthForm({ initialMode = 'login' }: { initialMode?: 'login' | 'reset' | 'profile' }) {
  const [mode, setMode] = useState<Mode>(initialMode);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [challenge, setChallenge] = useState<{ flow: Flow; sent: number } | null>(null);
  const [updated, setUpdated] = useState(false);
  const newPassword = mode === 'signup' || mode === 'reset';

  function changeMode(next: Mode) {
    setMode(next);
    setFullName('');
    setPassword('');
    setConfirm('');
    setError('');
    setChallenge(null);
  }

  async function submit() {
    if (busy || !supabase) return;
    Keyboard.dismiss();
    const invalid = updated ? null : validate(mode, email, password, confirm, fullName);
    setError(invalid ?? '');
    if (invalid) return;
    setBusy(true);
    try {
      const { auth } = supabase;
      const address = email.trim();
      if (mode === 'profile') {
        const { error } = await auth.updateUser(nameMetadata(fullName));
        if (error) throw error;
      } else if (mode === 'reset') {
        if (!updated) {
          const { error } = await auth.updateUser({ password });
          if (error) throw error;
          setUpdated(true);
          setPassword('');
          setConfirm('');
        }
        const { error } = await auth.signOut({ scope: 'local' });
        if (error) throw error;
      } else if (mode === 'forgot') {
        await resendOtp(auth, mode, address);
        setChallenge({ flow: mode, sent: Date.now() });
      } else {
        SecureStore.setItem(recoveryKey, '0');
        const credentials = { email: address, password };
        const { data, error } = mode === 'signup'
          ? await auth.signUp({ ...credentials, options: nameMetadata(fullName) })
          : await auth.signInWithPassword(credentials);
        if (error) throw error;
        if (mode === 'signup' && !data.session) {
          setPassword('');
          setConfirm('');
          setChallenge({ flow: mode, sent: Date.now() });
        }
      }
    } catch (err) {
      if (mode === 'login' && (err as { code?: string })?.code === 'email_not_confirmed') {
        changeMode('signup');
        setChallenge({ flow: 'signup', sent: 0 });
      } else setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  function link(next: Mode, label: string) {
    return (
      <Pressable accessibilityRole="button" disabled={busy} onPress={() => changeMode(next)}>
        <Text style={styles.link}>{label}</Text>
      </Pressable>
    );
  }

  return (
    <SafeAreaView style={styles.screen}>
      <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.form}>
            <Text style={styles.brand}>CareNest</Text>
            {challenge ? (
              <OtpForm {...challenge} email={email.trim()} onBack={() => changeMode('login')} />
            ) : <>
              <Text accessibilityRole="header" style={styles.title}>{titles[mode]}</Text>
              {mode === 'forgot' && (
                <Text style={styles.hint}>Nhập email đã đăng ký để nhận mã đặt lại mật khẩu.</Text>
              )}
              {mode === 'profile' && (
                <Text style={styles.hint}>Nhập họ tên của bạn để tiếp tục sử dụng CareNest.</Text>
              )}
              {(mode === 'signup' || mode === 'profile') && (
                <>
                  <Text style={styles.label}>Họ tên</Text>
                  <TextInput style={styles.input} accessibilityLabel="Họ tên" autoCapitalize="words"
                    autoComplete="name" autoCorrect={false} editable={!busy}
                    value={fullName} onChangeText={setFullName}
                    onSubmitEditing={mode === 'profile' ? submit : undefined} />
                </>
              )}
              {(mode === 'login' || mode === 'signup' || mode === 'forgot') && (
                <>
                  <Text style={styles.label}>Email</Text>
                  <TextInput style={styles.input} accessibilityLabel="Email" autoCapitalize="none"
                    keyboardType="email-address" autoComplete="email" autoCorrect={false}
                    editable={!busy} value={email} onChangeText={setEmail} />
                </>
              )}
              {updated && <Text style={styles.hint}>Đã đổi mật khẩu. Vui lòng đăng xuất để tiếp tục.</Text>}
              {!updated && mode !== 'forgot' && mode !== 'profile' && (
                <>
                  <Text style={styles.label}>{mode === 'reset' ? 'Mật khẩu mới' : 'Mật khẩu'}</Text>
                  <TextInput style={styles.input} accessibilityLabel="Mật khẩu" secureTextEntry
                    autoComplete={newPassword ? 'new-password' : 'current-password'}
                    editable={!busy} value={password} onChangeText={setPassword}
                    placeholder={newPassword ? 'Ít nhất 8 ký tự' : undefined}
                    placeholderTextColor={colors.text} />
                </>
              )}
              {!updated && newPassword && (
                <>
                  <Text style={styles.label}>Xác nhận mật khẩu</Text>
                  <TextInput style={styles.input} accessibilityLabel="Xác nhận mật khẩu" secureTextEntry
                    autoComplete="new-password" editable={!busy} value={confirm} onChangeText={setConfirm}
                    onSubmitEditing={submit} />
                </>
              )}
              {(!supabase || !!error) && (
                <Text accessibilityRole="alert" style={[styles.hint, (!supabase || !!error) && styles.error]}>
                  {!supabase ? 'Chưa cấu hình Supabase.' : error}
                </Text>
              )}
              <Pressable accessibilityRole="button" disabled={busy || !supabase} onPress={submit}
                style={({ pressed }) => [styles.primary, (pressed || busy || !supabase) && styles.dim]}>
                {busy ? <ActivityIndicator color={colors.background} /> : (
                  <Text style={styles.action}>{updated ? 'Đăng xuất' : mode === 'forgot' ? 'Gửi mã' : mode === 'profile' ? 'Lưu và tiếp tục' : titles[mode]}</Text>
                )}
              </Pressable>
              {mode === 'login' && link('forgot', 'Quên mật khẩu?')}
              {mode === 'login' && link('signup', 'Tạo tài khoản mới')}
              {(mode === 'signup' || mode === 'forgot') && link('login', 'Quay lại đăng nhập')}
            </>}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function OtpForm({ flow, email, sent, onBack }: {
  flow: Flow; email: string; sent: number; onBack: () => void;
}) {
  const [sentAt, setSentAt] = useState(sent);
  const [now, setNow] = useState(Date.now);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const remaining = secondsLeft(sentAt, 300, now);
  const wait = secondsLeft(sentAt, 60, now);
  const token = parseOtp(input);

  useEffect(() => {
    if (!sentAt) return;
    const timer = setInterval(() => {
      const time = Date.now();
      setNow(time);
      if (!secondsLeft(sentAt, 300, time)) clearInterval(timer);
    }, 1000);
    return () => clearInterval(timer);
  }, [sentAt]);

  async function request(resend: boolean) {
    if (busy || !supabase) return;
    Keyboard.dismiss();
    setError('');
    setBusy(true);
    try {
      if (resend) {
        if (secondsLeft(sentAt, 60, Date.now())) return;
        await resendOtp(supabase.auth, flow, email);
        const time = Date.now();
        setSentAt(time);
        setNow(time);
        setInput('');
      } else if (token && secondsLeft(sentAt, 300, Date.now())) {
        SecureStore.setItem(recoveryKey, flow === 'forgot' ? '1' : '0');
        await verifyCode(supabase.auth, flow, email, token);
      } else {
        setNow(Date.now());
      }
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  const disabled = busy || !remaining || !token;
  return (
    <>
      <Text accessibilityRole="header" style={styles.title}>
        {flow === 'signup' ? 'Xác nhận email' : 'Khôi phục mật khẩu'}
      </Text>
      <Text style={styles.hint}>{sentAt ? 'Nhập mã 6 chữ số gửi đến' : 'Yêu cầu mã xác nhận cho'} {email}</Text>
      {!!sentAt && (
        <>
          <Text style={styles.label}>Mã xác nhận</Text>
          <TextInput style={styles.input} accessibilityLabel="Mã xác nhận" autoFocus
            keyboardType="number-pad" textContentType="oneTimeCode" autoComplete="one-time-code"
            editable={!busy && !!remaining} value={input}
            onChangeText={(value) => { setInput(value.replace(/\D/g, '').slice(0, 6)); setError(''); }}
            onSubmitEditing={() => request(false)} />
          <Text style={styles.hint}>
            {remaining ? `Mã còn hiệu lực ${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, '0')}` : 'Mã đã hết hạn. Hãy gửi lại mã.'}
          </Text>
        </>
      )}
      {!!error && <Text accessibilityRole="alert" style={[styles.hint, styles.error]}>{error}</Text>}
      {busy && <ActivityIndicator color={colors.primary} />}
      {!!sentAt && (
        <Pressable accessibilityRole="button" disabled={disabled} onPress={() => request(false)}
          style={[styles.primary, disabled && styles.dim]}>
          <Text style={styles.action}>Xác nhận</Text>
        </Pressable>
      )}
      <Pressable accessibilityRole="button" disabled={busy || !!wait} onPress={() => request(true)}>
        <Text style={[styles.link, !!wait && styles.dim]}>{wait ? `Gửi lại sau ${wait}s` : 'Gửi lại mã'}</Text>
      </Pressable>
      <Pressable accessibilityRole="button" disabled={busy} onPress={onBack}>
        <Text style={styles.link}>Quay lại đăng nhập</Text>
      </Pressable>
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { flexGrow: 1, justifyContent: 'center', padding: 24 },
  form: { width: '100%', maxWidth: 440, alignSelf: 'center' },
  brand: { ...typography.title, color: colors.heading, textAlign: 'center', marginBottom: 32 },
  title: { fontSize: 26, fontWeight: '700', color: colors.heading, marginBottom: 6 },
  label: { fontSize: 16, fontWeight: '600', color: colors.heading, marginTop: 18, marginBottom: 7 },
  input: {
    color: colors.heading, fontSize: 17, minHeight: 52, paddingHorizontal: 15,
    borderWidth: 1, borderColor: colors.primary, backgroundColor: colors.mist, borderRadius: 14,
  },
  hint: { fontSize: 16, lineHeight: 23, color: colors.text, marginTop: 14 },
  error: { color: colors.error },
  primary: {
    backgroundColor: colors.heading, borderRadius: 16, minHeight: 54, justifyContent: 'center',
    alignItems: 'center', marginTop: 24, marginBottom: 8,
  },
  action: { color: colors.background, fontWeight: '700', fontSize: 17 },
  dim: { opacity: 0.65 },
  link: { color: colors.heading, paddingVertical: 13, textAlign: 'center', fontSize: 16, fontWeight: '600' },
});
