import { useCallback, useEffect, useState } from 'react';
import FairVerifier from '../components/FairVerifier';
import { api, errorMessage } from '../lib/api';
import type { FairSeed, RevealedSeed, RotateResult } from '../types';

export default function FairnessPage() {
  const [seed, setSeed] = useState<FairSeed | null>(null);
  const [revealed, setRevealed] = useState<RevealedSeed[]>([]);
  const [newClientSeed, setNewClientSeed] = useState('');
  const [msg, setMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [prefill, setPrefill] = useState<{ n: number; server: string; client: string } | null>(null);

  const load = useCallback(async () => {
    const [s, r] = await Promise.all([
      api<FairSeed>('/fair/seed'),
      api<RevealedSeed[]>('/fair/revealed'),
    ]);
    setSeed(s);
    setRevealed(r);
  }, []);

  useEffect(() => {
    load().catch((e) => setMsg({ kind: 'err', text: errorMessage(e) }));
  }, [load]);

  async function rotate() {
    setMsg(null);
    try {
      const r = await api<RotateResult>('/fair/rotate', {
        method: 'POST',
        body: newClientSeed.trim() ? { clientSeed: newClientSeed.trim() } : {},
      });
      setNewClientSeed('');
      setMsg({
        kind: 'ok',
        text: `Old secret revealed (${r.revealed.betsPlayed} bets played). It is in the list below, ready to verify.`,
      });
      await load();
    } catch (err) {
      setMsg({ kind: 'err', text: errorMessage(err) });
    }
  }

  return (
    <>
      <h1>Provably fair</h1>
      <p className="muted">
        Before you bet, we show you a fingerprint (hash) of our secret seed. We can't change the secret afterwards
        without the fingerprint no longer matching. Each result comes from the secret, your client seed and a bet
        counter. Rotate to reveal the old secret, then check every bet yourself.
      </p>

      {msg && <div className={`msg ${msg.kind}`}>{msg.text}</div>}

      <div className="card">
        <h2>Your active seed pair</h2>
        {seed ? (
          <>
            <p className="small muted">Server seed fingerprint (SHA-256)</p>
            <p className="mono">{seed.serverSeedHash}</p>
            <div className="two-col">
              <div>
                <p className="small muted">Client seed</p>
                <p className="mono">{seed.clientSeed}</p>
              </div>
              <div>
                <p className="small muted">Bets so far (nonce)</p>
                <p className="mono">{seed.nonce}</p>
              </div>
            </div>
            <div className="form-row">
              <input
                className="input"
                placeholder="optional: your own client seed for the next pair"
                value={newClientSeed}
                onChange={(e) => setNewClientSeed(e.target.value)}
              />
              <button className="btn ghost" onClick={rotate}>
                Rotate and reveal old secret
              </button>
            </div>
          </>
        ) : (
          <p className="muted">Loading…</p>
        )}
      </div>

      <div className="card">
        {/* <h2>Revealed seeds</h2> */}
        <h2>
          Revealed seeds <span className="count">{revealed.length} total</span>
        </h2>
        {revealed.length === 0 ? (
          <p className="muted">None yet. Play some rounds, then rotate.</p>
        ) : (
          <div className="table-wrap">
            <table className="stack">
              <thead>
                <tr>
                  <th>Revealed</th>
                  <th className="num">Bets</th>
                  <th>Fingerprint</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {revealed.map((r) => (
                  <tr key={r.id}>
                    <td className="first">{new Date(r.revealedAt).toLocaleString()}</td>
                    <td className="num" data-label="Bets">{r.betsPlayed}</td>
                    <td className="mono" data-label="Fingerprint">{r.serverSeedHash.slice(0, 16)}…</td>
                    <td className="actions">
                      <button
                        className="btn small ghost"
                        onClick={() =>
                          setPrefill({ n: Date.now(), server: r.serverSeed, client: r.clientSeed })
                        }
                      >
                        Verify
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="card">
        <h2>Verify a round</h2>
        <p className="muted small">
          This runs in your browser with the Web Crypto API. Our server is not involved. Use the nonce shown in
          your round history (the first bet on a seed pair is nonce 0).
        </p>
        <FairVerifier
          key={prefill?.n ?? 'blank'}
          initialServerSeed={prefill?.server}
          initialClientSeed={prefill?.client}
        />
      </div>
    </>
  );
}