// Encryption at rest for the on-phone cache of medicines and doses (security review M6, MASVS-STORAGE-1).
// AES-256-GCM through expo-crypto (a maintained Expo package, native on iOS and Android). The 256-bit key is
// random, made on first use and kept only in the system keystore through expo-secure-store, readable only while the
// phone is unlocked and never restored to another phone. The cache then holds `enc1:<base64 iv+ciphertext+tag>`.
//
// The web preview has no keystore, so there nothing is encrypted (it holds synthetic dev data only).
// Anything that cannot be read (key lost after a restore, a damaged value) reads as "no cache": the app
// loads again from the server, and nothing is guessed.
import * as SecureStore from 'expo-secure-store';
import { AESEncryptionKey, AESSealedData, aesDecryptAsync, aesEncryptAsync } from 'expo-crypto';
import { usesSecureHardwareStore } from '../auth/secure-storage';

export const AT_REST_PREFIX = 'enc1:';
export const CACHE_KEY_NAME = 'ayoreni_cache_key_v1';

let keyPromise: Promise<AESEncryptionKey> | null = null;

async function loadKey(): Promise<AESEncryptionKey> {
  const existing = await SecureStore.getItemAsync(CACHE_KEY_NAME);
  if (existing) return AESEncryptionKey.import(existing, 'base64');
  const key = await AESEncryptionKey.generate(256);
  await SecureStore.setItemAsync(CACHE_KEY_NAME, await key.encoded('base64'), {
    keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  });
  return key;
}

function cacheKey(): Promise<AESEncryptionKey> {
  if (!keyPromise) {
    keyPromise = loadKey().catch((e) => {
      keyPromise = null;
      throw e;
    });
  }
  return keyPromise;
}

function base64Bytes(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

/** True where the cache is encrypted (the phone apps); false on the web preview. */
export function cacheIsEncrypted(): boolean {
  return usesSecureHardwareStore();
}

/** Seals text for storage. Throws if the key cannot be used: callers then store nothing rather than plain text. */
export async function sealForStorage(plain: string): Promise<string> {
  if (!cacheIsEncrypted()) return plain;
  const sealed = await aesEncryptAsync(new TextEncoder().encode(plain), await cacheKey());
  return AT_REST_PREFIX + (await sealed.combined('base64'));
}

export type OpenResult = { kind: 'plain'; text: string } | { kind: 'decrypted'; text: string } | { kind: 'unreadable' };

/**
 * Reads a stored value. A value without the prefix is the old plain cache ('plain': the caller re-saves it sealed).
 * A sealed value that cannot be opened is 'unreadable'.
 */
export async function openFromStorage(stored: string): Promise<OpenResult> {
  if (!stored.startsWith(AT_REST_PREFIX)) return { kind: 'plain', text: stored };
  if (!cacheIsEncrypted()) return { kind: 'unreadable' };
  try {
    // T02-26: the bytes, never the base64 string. On Android `fromCombined` takes a byte array only, so a string threw
    // and every sealed cache read as unreadable (no saved Today after an offline restart).
    const sealed = AESSealedData.fromCombined(base64Bytes(stored.slice(AT_REST_PREFIX.length)));
    const bytes = await aesDecryptAsync(sealed, await cacheKey());
    return { kind: 'decrypted', text: new TextDecoder().decode(bytes) };
  } catch {
    return { kind: 'unreadable' };
  }
}

/** Forgets the key (local wipe): any sealed copy left anywhere is unreadable from then on. */
export async function destroyCacheKey(): Promise<void> {
  keyPromise = null;
  try {
    await SecureStore.deleteItemAsync(CACHE_KEY_NAME);
  } catch {
    // Nothing stored.
  }
}
