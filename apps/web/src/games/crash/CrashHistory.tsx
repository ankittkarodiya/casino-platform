import { useState } from 'react';
import { crashPointFromSeed, sha256Hex } from '../../lib/fair';
import type { CrashRecent } from '../../types';

export default function CrashHistory({ recent }: { recent: CrashRecent[] }) {
  const [checked, setChecked] = useState<{ round: number; ok: boolean } | null>(null);
  const latest = recent[0];

  // Runs in your browser: no help from our server
  async function verify() {
    if (!latest) return;
    const [hash, point] = await Promise.all([
      sha256Hex(latest.serverSeed),
      crashPointFromSeed(latest.serverSeed),
    ]);
    setChecked({
      round: latest.roundNumber,
      ok: hash === latest.serverSeedHash && point === latest.crashPoint,
    });
  }

  if (!latest) return <p className="muted small">No finished rounds yet.</p>;

  return (
    <div className="crash-recent">
      <div className="pills">
        {recent.map((r) => (
          <span key={r.roundNumber} className={`pill ${r.crashPoint >= 200 ? 'hi' : 'lo'}`}>
            {(r.crashPoint / 100).toFixed(2)}×
          </span>
        ))}
      </div>
      <div className="verifyrow">
        <span className="muted small">
          Round #{latest.roundNumber} crashed at {(latest.crashPoint / 100).toFixed(2)}×
        </span>
        {checked?.round === latest.roundNumber ? (
          <span className={checked.ok ? 'win-text small' : 'lose-text small'}>
            {checked.ok ? '✓ Verified in your browser' : '✗ Mismatch'}
          </span>
        ) : (
          <button className="btn small ghost" onClick={verify}>
            Verify
          </button>
        )}
      </div>
    </div>
  );
}