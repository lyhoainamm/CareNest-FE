import test from 'node:test';
import assert from 'node:assert/strict';
import * as auth from '../src/features/auth/auth.ts';

test('OTP boundaries and paste', () => {
  assert.equal(auth.secondsLeft(1000, 60, 60999), 1);
  assert.equal(auth.secondsLeft(1000, 60, 61000), 0);
  assert.equal(auth.secondsLeft(1000, 300, 301000), 0);
  assert.ok(auth.parseOtp('012 345')?.startsWith('0'));
  for (const invalid of ['12345', '1234567', '12345a']) assert.ok(!auth.parseOtp(invalid));
});

test('signup and recovery use distinct verification and resend methods', async () => {
  const email = 'test@example.invalid';
  const calls = [];
  const client = {
    verifyOtp: async ({ type }) => { calls.push(type); return { data: { session: {} } }; },
    resend: async ({ type }) => { calls.push('resend-' + type); return {}; },
    resetPasswordForEmail: async (...args) => { assert.deepEqual(args, [email]); calls.push('reset'); return {}; },
  };
  for (const flow of ['signup', 'forgot']) {
    await auth.resendOtp(client, flow, email);
    await auth.verifyCode(client, flow, email, '012345');
  }
  assert.deepEqual(calls, ['resend-signup', 'signup', 'reset', 'recovery']);
  client.verifyOtp = async () => ({ error: { code: 'otp_expired' } });
  await assert.rejects(auth.verifyCode(client, 'forgot', email, '012345'), { code: 'otp_expired' });
});

test('recovery never opens Home and requires valid password', () => {
  assert.equal(auth.authScreen(true, true), 'reset');
  assert.equal(auth.authScreen(false, true), 'login');
  assert.equal(auth.authScreen(true, false), 'home');
  assert.ok(auth.validate('reset', '', '1234567', '1234567'));
  assert.ok(auth.validate('reset', '', '12345678', '12345679'));
  assert.equal(auth.validate('reset', '', '12345678', '12345678'), null);
  assert.match(auth.errorMessage({ code: 'otp_expired' }), /hết hạn/);
  assert.match(auth.errorMessage({ code: 'over_email_send_rate_limit' }), /thử lại/);
  assert.match(auth.errorMessage(new TypeError()), /kết nối/);
});
