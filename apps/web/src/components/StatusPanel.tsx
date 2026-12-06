import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import type { SystemStatus } from '../dashTypes';

function uptime(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

export default function StatusPanel() {
  const [status, setStatus] = useState<SystemStatus | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const load = () =>
      api<SystemStatus>('/system/status')
        .then((s) => {
          if (cancelled) return;
          setStatus(s);
          setFailed(false);
        })
        .catch(() => {
          if (!cancelled) setFailed(true);
        });
    load();
    const id = setInterval(load, 15000);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, []);

  const rows: { name: string; ok: boolean; note: string }[] = status
    ? [
        { name: 'API server', ok: status.api.ok, note: `up ${uptime(status.api.uptimeSeconds)}` },
        { name: 'Database', ok: status.database.ok, note: `${status.database.latencyMs} ms` },
        {
          name: 'Game engine',
          ok: status.gameEngine.ok,
          note: status.gameEngine.round
            ? `round #${status.gameEngine.round} · ${status.gameEngine.phase}`
            : status.gameEngine.phase,
        },
      ]
    : [];

  return (
    <div className="card">
      <h2>System status</h2>
      {failed && <p className="lose-text small">Cannot reach the API.</p>}
      {!status && !failed && <p className="muted">Checking…</p>}
      <ul className="status-list">
        {rows.map((r) => (
          <li key={r.name}>
            <span>
              <i className={r.ok ? 'dot' : 'dot off'} /> {r.name}
            </span>
            <span className="muted small">{r.note}</span>
          </li>
        ))}
      </ul>
      {status && (
        <p className="muted small">
          Node {status.node} · {status.memoryMb} MB
        </p>
      )}
    </div>
  );
}