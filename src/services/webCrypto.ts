import { CryptoDigestAlgorithm, digest, getRandomValues } from 'expo-crypto';

// Supabase PKCE needs these two Web Crypto methods on native devices.
if (!globalThis.crypto) Object.defineProperty(globalThis, 'crypto', { value: {} });
if (!globalThis.crypto.getRandomValues) {
  Object.assign(globalThis.crypto, { getRandomValues });
}
if (!globalThis.crypto.subtle) {
  Object.assign(globalThis.crypto, {
    subtle: {
      digest(algorithm: string, data: BufferSource) {
        if (algorithm !== 'SHA-256') throw new Error('Unsupported digest');
        return digest(CryptoDigestAlgorithm.SHA256, data);
      },
    },
  });
}
