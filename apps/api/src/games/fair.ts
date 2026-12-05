import { createHash, createHmac, randomBytes } from 'crypto';

export const newServerSeed = (): string => randomBytes(32).toString('hex');
export const newClientSeed = (): string => randomBytes(8).toString('hex');

// The fingerprint shown to the player BEFORE they bet
export const hashServerSeed = (serverSeed: string): string =>
  createHash('sha256').update(serverSeed).digest('hex');

export function hmacHex(
  serverSeed: string,
  clientSeed: string,
  nonce: number,
): string {
  return createHmac('sha256', serverSeed)
    .update(`${clientSeed}:${nonce}`)
    .digest('hex');
}

// First 8 hex characters (32 bits) scaled to a whole number from 0 to 9999.
// Integer math only, so anyone can reproduce it exactly.
export function rollFromHmac(hex: string): number {
  const n = BigInt(`0x${hex.slice(0, 8)}`);
  return Number((n * 10000n) >> 32n);
}

export function rollFor(
  serverSeed: string,
  clientSeed: string,
  nonce: number,
): number {
  return rollFromHmac(hmacHex(serverSeed, clientSeed, nonce));
}