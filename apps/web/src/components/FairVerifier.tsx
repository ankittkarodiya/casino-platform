import { useState } from 'react';
import { hmacSha256Hex, rollFromHmac, sha256Hex } from '../lib/fair';
import { limboFromHex, rouletteColor, rouletteFromHex, slotsFromHex } from '../lib/gameMath';

interface Props {
  initialServerSeed?: string;
  initialClientSeed?: string;
}

interface Out {
  hash: string;
  hmac: string;
  roll: number;
}

export default function FairVerifier({
  initialServerSeed = '',
  initialClientSeed = '',
}: Props) {
  const [serverSeed, setServerSeed] = useState(initialServerSeed);
  const [clientSeed, setClientSeed] = useState(initialClientSeed);
  const [nonce, setNonce] = useState('0');
  const [error, setError] = useState<string | null>(null);
  const [out, setOut] = useState<Out | null>(null);

  async function verify() {
    const s = serverSeed.trim();
    const c = clientSeed.trim();
    const n = Number(nonce);
    if (!s || !c || !Number.isInteger(n) || n < 0) {
      setError('Fill in all three fields (nonce is a whole number, 0 or more).');
      setOut(null);
      return;
    }
    setError(null);
    const hash = await sha256Hex(s);
    const hmac = await hmacSha256Hex(s, `${c}:${n}`);
    setOut({ hash, hmac, roll: rollFromHmac(hmac) });
  }

  const pocket = out ? rouletteFromHex(out.hmac) : 0;

  return (
    <div>
      <div className="field">
        <label>Server seed (revealed after you rotate)</label>
        <input
          className="input mono"
          value={serverSeed}
          onChange={(e) => setServerSeed(e.target.value)}
        />
      </div>
      <div className="two-col">
        <div className="field">
          <label>Client seed</label>
          <input
            className="input mono"
            value={clientSeed}
            onChange={(e) => setClientSeed(e.target.value)}
          />
        </div>
        <div className="field">
          <label>Nonce (round number, starts at 0)</label>
          <input
            className="input"
            inputMode="numeric"
            value={nonce}
            onChange={(e) => setNonce(e.target.value.replace(/\D/g, ''))}
          />
        </div>
      </div>

      <button className="btn primary" onClick={verify}>
        Verify in my browser
      </button>
      {error && <div className="msg err">{error}</div>}

      {out && (
        <div className="card inner">
          <p className="small muted">SHA-256 of the server seed (must match the fingerprint you saw before betting)</p>
          <p className="mono">{out.hash}</p>
          <p className="small muted">HMAC-SHA256 result</p>
          <p className="mono">{out.hmac}</p>

          <p className="small muted">What this bet gave in each game</p>
          <ul className="status-list">
            <li>
              <span>Coin Flip</span>
              <strong>{out.roll < 5000 ? 'Heads' : 'Tails'}</strong>
            </li>
            <li>
              <span>Dice roll</span>
              <strong>{(out.roll / 100).toFixed(2)}</strong>
            </li>
            <li>
              <span>Limbo multiplier</span>
              <strong>{(limboFromHex(out.hmac) / 100).toFixed(2)}×</strong>
            </li>
            <li>
              <span>Roulette</span>
              <strong>
                {pocket} {rouletteColor(pocket)}
              </strong>
            </li>
            <li>
              <span>Slots</span>
              <strong>{slotsFromHex(out.hmac).join(' ')}</strong>
            </li>
          </ul>
          <p className="small muted">
            Dice wins "under X" when the roll is below X and "over X" when it is X or higher. A bet only ever
            uses the line of the game you played.
          </p>
        </div>
      )}
    </div>
  );
}