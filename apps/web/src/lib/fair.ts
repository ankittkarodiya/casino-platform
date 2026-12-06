// Same maths as the server, but run in YOUR browser with the Web Crypto API.
// If this agrees with the server, the server could not have cheated.
const encoder = new TextEncoder();

function toHex(buffer: ArrayBuffer): string {
  return [...new Uint8Array(buffer)]
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function sha256Hex(text: string): Promise<string> {
  return toHex(await crypto.subtle.digest('SHA-256', encoder.encode(text)));
}

export async function hmacSha256Hex(key: string, message: string): Promise<string> {
  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    encoder.encode(key),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  return toHex(await crypto.subtle.sign('HMAC', cryptoKey, encoder.encode(message)));
}

// First 8 hex characters scaled to a whole number from 0 to 9999
export function rollFromHmac(hex: string): number {
  const n = BigInt(`0x${hex.slice(0, 8)}`);
  return Number((n * 10000n) >> 32n);
}

// Crash point in hundredths (250 = 2.50x), recomputed from a revealed round secret
export async function crashPointFromSeed(serverSeed: string): Promise<number> {
  const hex = await hmacSha256Hex(serverSeed, 'crash');
  const h = BigInt(`0x${hex.slice(0, 13)}`); // 52 bits
  const E = 2n ** 52n;
  let raw = (99n * E) / (E - h);
  if (raw > 1_000_000n) raw = 1_000_000n;
  if (raw < 100n) raw = 100n;
  return Number(raw);
}