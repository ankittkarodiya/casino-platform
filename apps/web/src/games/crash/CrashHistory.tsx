import { useState } from 'react';
import { crashPointFromSeed, sha256Hex } from '../../lib/fair';
import type { CrashRecent } from '../../types';

export default function CrashHistory({ recent }: { recent: CrashRecent[] }) {
  const [checks, setChecks] = useState<Record<number, 'ok' | 'bad'>>({});

  // Runs in your browser: no help from our server
  async function verify(r: CrashRecent) {
    const [hash, point] = await Promise.all([
      sha256Hex(r.serverSeed),
      crashPointFromSeed(r.serverSeed),
    ]);
    const ok = hash === r.serverSeedHash && point === r.crashPoint;
    setChecks((c) => ({ ...c, [r.roundNumber]: ok ? 'ok' : 'bad' }));
  }

  if (recent.length === 0) return <p className="muted">No finished rounds yet.</p>;

  return (
    <>
      <div className="pills">
        {recent.map((r) => (
          <span key={r.roundNumber} className={`pill ${r.crashPoint >= 200 ? 'hi' : 'lo'}`}>
            {(r.crashPoint / 100).toFixed(2)}×
          </span>
        ))}
      </div>

      <div className="table-wrap" style={{ marginTop: '1rem' }}>
        <table className="stack">
          <thead>
            <tr>
              <th>Round</th>
              <th className="num">Crashed at</th>
              <th>Fingerprint shown before the round</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {recent.slice(0, 8).map((r) => (
              <tr key={r.roundNumber}>
                <td className="first">#{r.roundNumber}</td>
                <td className="num" data-label="Crashed at">{(r.crashPoint / 100).toFixed(2)}×</td>
                <td className="mono" data-label="Fingerprint">{r.serverSeedHash.slice(0, 20)}…</td>
                <td className="actions">
                  {checks[r.roundNumber] === 'ok' ? (
                    <span className="win-text">✓ Verified</span>
                  ) : checks[r.roundNumber] === 'bad' ? (
                    <span className="lose-text">✗ Mismatch</span>
                  ) : (
                    <button className="btn small ghost" onClick={() => verify(r)}>
                      Verify
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="muted small">
        Verify checks two things in your browser: the revealed secret hashes to the fingerprint shown before the
        round, and the secret produces the crash point.
      </p>
    </>
  );
}