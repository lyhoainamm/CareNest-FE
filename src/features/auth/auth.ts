import type { SupabaseClient } from '@supabase/supabase-js';

type Auth = SupabaseClient['auth'];
export type Flow = 'signup' | 'forgot';
export const recoveryKey = 'carenest-recovery';

export function nameMetadata(name: string) {
  return { data: { full_name: name.trim() } };
}

export function authScreen(hasSession: boolean, recovering: boolean, fullName: unknown) {
  if (!hasSession) return 'login';
  if (recovering) return 'reset';
  return typeof fullName === 'string' && fullName.trim() ? 'home' : 'profile';
}

export function secondsLeft(sent: number, duration: number, now: number) {
  return Math.max(0, Math.ceil((sent + duration * 1000 - now) / 1000));
}

export function parseOtp(input: string) {
  const code = input.replace(/\s/g, '');
  return /^\d{6}$/.test(code) ? code : null;
}

export async function resendOtp(auth: Auth, flow: Flow, email: string) {
  const { error } = flow === 'signup'
    ? await auth.resend({ type: 'signup', email })
    : await auth.resetPasswordForEmail(email);
  if (error) throw error;
}

export async function verifyCode(auth: Auth, flow: Flow, email: string, token: string) {
  const { data, error } = await auth.verifyOtp({
    email, token, type: flow === 'signup' ? 'signup' : 'recovery',
  });
  if (error) throw error;
  if (!data.session) throw new Error();
}

export type Mode = 'login' | 'signup' | 'forgot' | 'reset' | 'profile';

export function validate(mode: Mode, email: string, password: string, confirm: string, fullName = '') {
  if ((mode === 'signup' || mode === 'profile') && !fullName.trim()) {
    return 'Vui lòng nhập họ tên.';
  }
  if (mode === 'profile') return null;
  if (mode !== 'reset' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    return 'Vui lòng nhập địa chỉ email hợp lệ.';
  }
  if (mode === 'forgot') return null;
  if (!password) return 'Vui lòng nhập mật khẩu.';
  if (mode === 'login') return null;
  if (password.length < 8) return 'Mật khẩu cần ít nhất 8 ký tự.';
  if (password !== confirm) return 'Hai mật khẩu chưa khớp.';
  return null;
}

export function errorMessage(error: unknown) {
  const code = error && typeof error === 'object' && 'code' in error ? error.code : null;
  if (error && typeof error === 'object' && 'status' in error && error.status === 429) {
    return 'Đã đạt giới hạn gửi mã. Vui lòng thử lại sau.';
  }
  switch (code) {
    case 'otp_expired':
    case 'invalid_otp':
    case 'validation_failed': return 'Mã không đúng hoặc đã hết hạn. Hãy kiểm tra mã mới nhất.';
    case 'invalid_credentials': return 'Email hoặc mật khẩu chưa đúng.';
    case 'email_not_confirmed': return 'Email chưa xác nhận. Hãy yêu cầu mã mới.';
    case 'user_already_exists': return 'Email đã đăng ký. Hãy đăng nhập hoặc đặt lại mật khẩu.';
    case 'weak_password': return 'Hãy chọn mật khẩu mạnh hơn.';
    case 'same_password': return 'Hãy chọn mật khẩu khác mật khẩu cũ.';
    case 'over_request_rate_limit':
    case 'over_email_send_rate_limit': return 'Bạn thao tác quá nhanh. Vui lòng thử lại sau.';
    case 'signup_disabled': return 'Đăng ký đang tạm đóng.';
    default: return 'Không thể hoàn tất. Kiểm tra kết nối và thử lại.';
  }
}
