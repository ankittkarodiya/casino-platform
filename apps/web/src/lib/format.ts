// Chips travel from the API as strings (they can exceed JS safe integers)
export function formatChips(value: string | number | bigint): string {
  try {
    return BigInt(value).toLocaleString('en-US');
  } catch {
    return String(value);
  }
}

export function formatSigned(value: bigint): string {
  return (value > 0n ? '+' : '') + value.toLocaleString('en-US');
}

export function isValidBet(bet: string): boolean {
  const n = Number(bet);
  return Number.isInteger(n) && n >= 10 && n <= 1_000_000;
}