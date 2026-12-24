// TEST ONLY. AES-GCM stand-in for expo-crypto (a native module that can't load in Node), on node:crypto.
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

export class AESEncryptionKey {
  constructor(private raw: Uint8Array) {}
  static async generate(_size = 256) { return new AESEncryptionKey(randomBytes(32)); }
  static async import(b64: string, _enc: 'hex' | 'base64') { return new AESEncryptionKey(Buffer.from(b64, 'base64')); }
  async encoded(_enc: 'hex' | 'base64') { return Buffer.from(this.raw).toString('base64'); }
  get bytes() { return this.raw; }
}
export class AESSealedData {
  constructor(private buf: Buffer) {}
  // Like Android (expo-crypto 57): a byte array only. A base64 string is refused, as the native module refuses it.
  static fromCombined(bytes: Uint8Array) {
    if (!(bytes instanceof Uint8Array)) throw new TypeError('fromCombined takes a byte array');
    const b = Buffer.from(bytes);
    if (b.length < 28) throw new Error('bad sealed data');
    return new AESSealedData(b);
  }
  async combined(_enc: 'base64') { return this.buf.toString('base64'); }
  get raw() { return this.buf; }
}
export async function aesEncryptAsync(plain: Uint8Array, key: AESEncryptionKey) {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', key.bytes, iv);
  const ct = Buffer.concat([c.update(plain), c.final()]);
  return new AESSealedData(Buffer.concat([iv, ct, c.getAuthTag()]));
}
export async function aesDecryptAsync(sealed: AESSealedData, key: AESEncryptionKey) {
  const b = sealed.raw;
  const d = createDecipheriv('aes-256-gcm', key.bytes, b.subarray(0, 12));
  d.setAuthTag(b.subarray(b.length - 16));
  return new Uint8Array(Buffer.concat([d.update(b.subarray(12, b.length - 16)), d.final()]));
}
