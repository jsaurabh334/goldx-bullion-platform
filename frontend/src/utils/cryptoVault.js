/**
 * Work 18.9: Web Cryptography SubtleCrypto Key Derivation
 * Client-Side AES-GCM 256-bit encryption for sensitive local session caching
 */

const SALT = new TextEncoder().encode('goldfx_institutional_vault_salt_2026');

async function getKey(secret) {
  const enc = new TextEncoder();
  const keyMaterial = await window.crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );

  return window.crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: SALT,
      iterations: 100000,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function encryptSensitiveData(plainText, secret = 'goldfx_session_key') {
  try {
    const key = await getKey(secret);
    const iv = window.crypto.getRandomValues(new Uint8Array(12));
    const encoded = new TextEncoder().encode(plainText);
    const ciphertext = await window.crypto.subtle.encrypt(
      { name: 'AES-GCM', iv },
      key,
      encoded
    );

    const combined = new Uint8Array(iv.length + ciphertext.byteLength);
    combined.set(iv);
    combined.set(new Uint8Array(ciphertext), iv.length);

    return btoa(String.fromCharCode(...combined));
  } catch {
    return plainText; // graceful fallback
  }
}

export async function decryptSensitiveData(cipherBase64, secret = 'goldfx_session_key') {
  try {
    const raw = Uint8Array.from(atob(cipherBase64), (c) => c.charCodeAt(0));
    const iv = raw.slice(0, 12);
    const data = raw.slice(12);
    const key = await getKey(secret);

    const decrypted = await window.crypto.subtle.decrypt(
      { name: 'AES-GCM', iv },
      key,
      data
    );

    return new TextDecoder().decode(decrypted);
  } catch {
    return cipherBase64; // graceful fallback
  }
}
