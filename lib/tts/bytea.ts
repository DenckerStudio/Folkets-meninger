/**
 * PostgREST returns Postgres bytea as `\x` + hex; JSON upserts must use the same form.
 */

export function encodeByteaForPostgrest(audio: Uint8Array): string {
  return `\\x${Buffer.from(audio).toString('hex')}`;
}

export function decodeByteaFromPostgrest(value: unknown): Uint8Array | null {
  if (value instanceof Uint8Array) return value;
  if (value instanceof ArrayBuffer) return new Uint8Array(value);
  if (ArrayBuffer.isView(value)) {
    return new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
  }
  if (typeof value !== 'string' || !value) return null;

  const hex = value.startsWith('\\x') ? value.slice(2) : value;
  if (!/^[0-9a-fA-F]*$/.test(hex) || hex.length % 2 !== 0) return null;
  return Uint8Array.from(Buffer.from(hex, 'hex'));
}