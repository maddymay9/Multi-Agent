import { EncryptedBackupEnvelope } from '../types';

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function deriveAesKey(
  password: string,
  salt: Uint8Array,
  iterations: number
): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    enc.encode(password),
    'PBKDF2',
    false,
    ['deriveKey']
  );
  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt.buffer as ArrayBuffer,
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function encryptBackupString(
  plaintextJson: string,
  password: string
): Promise<EncryptedBackupEnvelope> {
  if (!crypto?.subtle) {
    throw new Error('เบราว์เซอร์นี้ไม่รองรับ Web Crypto (ต้องรันผ่าน HTTPS หรือ localhost)');
  }
  const iterations = 120000;
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveAesKey(password, salt, iterations);
  const encoded = new TextEncoder().encode(plaintextJson);
  const cipherBuf = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: iv.buffer as ArrayBuffer },
    key,
    encoded
  );
  return {
    encrypted: true,
    algorithm: 'AES-GCM',
    kdf: 'PBKDF2-SHA256',
    iterations,
    salt: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(new Uint8Array(cipherBuf)),
    exportedAt: Date.now(),
  };
}

export async function decryptBackupEnvelope(
  envelope: EncryptedBackupEnvelope,
  password: string
): Promise<string> {
  if (!crypto?.subtle) {
    throw new Error('เบราว์เซอร์นี้ไม่รองรับ Web Crypto');
  }
  const salt = base64ToBytes(envelope.salt);
  const iv = base64ToBytes(envelope.iv);
  const ciphertext = base64ToBytes(envelope.ciphertext);
  const key = await deriveAesKey(password, salt, envelope.iterations || 120000);
  try {
    const plainBuf = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: iv.buffer as ArrayBuffer },
      key,
      ciphertext.buffer as ArrayBuffer
    );
    return new TextDecoder().decode(plainBuf);
  } catch {
    throw new Error('รหัสผ่านไม่ถูกต้อง หรือไฟล์สำรองเสียหาย');
  }
}

export function isEncryptedBackupEnvelope(obj: unknown): obj is EncryptedBackupEnvelope {
  return Boolean(
    obj &&
      typeof obj === 'object' &&
      (obj as EncryptedBackupEnvelope).encrypted === true &&
      typeof (obj as EncryptedBackupEnvelope).ciphertext === 'string' &&
      typeof (obj as EncryptedBackupEnvelope).salt === 'string' &&
      typeof (obj as EncryptedBackupEnvelope).iv === 'string'
  );
}
