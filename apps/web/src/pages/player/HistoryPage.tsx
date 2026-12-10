import { useState } from 'react';
import ListHeader from '../../components/ListHeader';
import PageHeader from '../../components/PageHeader';
import Pager from '../../components/Pager';
import { formatChips, formatSigned } from '../../lib/format';
import { activityLabel, gameName } from '../../lib/labels';
import { usePaged } from '../../lib/usePaged';
import type { ActivityRow, MyRound } from '../../dashTypes';

type Tab = 'games' | 'wallet';

export default function HistoryPage() {
  const [tab, setTab] = useState<Tab>('games');
  const rounds = usePaged<MyRound>('/reports/my-rounds', {}, { limit: 20, enabled: tab === 'games' });
  const wallet = usePaged<ActivityRow>('/reports/my-activity', {}, { limit: 20, enabled: tab === 'wallet' });

  return (
    <>
      <PageHeader
        title="History"
        subtitle={
          tab === 'games'
            ? 'One line per game you played, newest first'
            : 'Every change to your chip balance. A winning bet shows two lines: the stake leaving and the payout arriving.'
        }
      />

      <div className="tabs">
        <button className={tab === 'games' ? 'seg on' : 'seg'} onClick={() => setTab('games')}>
          Games
        </button>
        <button className={tab === 'wallet' ? 'seg on' : 'seg'} onClick={() => setTab('wallet')}>
          Wallet
        </button>
      </div>

      {tab === 'games' ? (
        <div className="card">
          {rounds.error && <div className="msg err">{rounds.error}</div>}
          <ListHeader
            total={rounds.total}
            loaded={rounds.loaded}
            limit={rounds.limit}
            onLimitChange={rounds.setLimit}
          />
          {rounds.rows === null ? (
            <p className="muted">Loading…</p>
          ) : rounds.rows.length === 0 ? (
            <p className="muted">No games yet.</p>
          ) : (
            <>
              <div className="table-wrap">
                <table className="stack">
                  <thead>
                    <tr>
                      <th>Time</th>
                      <th>Game</th>
                      <th>Result</th>
                      <th className="num">Bet</th>
                      <th className="num">Profit</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rounds.rows.map((r) => {
                      const profit = BigInt(r.payout) - BigInt(r.bet);
                      return (
                        <tr key={r.id}>
                          <td className="first muted small">{new Date(r.createdAt).toLocaleString()}</td>
                          <td data-label="Game">{gameName(r.game)}</td>
                          <td data-label="Result">{r.summary ?? '—'}</td>
                          <td className="num" data-label="Bet">{formatChips(r.bet)}</td>
                          <td
                            className={`num ${profit > 0n ? 'win-text' : profit < 0n ? 'lose-text' : ''}`}
                            data-label="Profit"
                          >
                            {formatSigned(profit)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <Pager offset={rounds.offset} limit={rounds.limit} total={rounds.total} onChange={rounds.setOffset} />
            </>
          )}
        </div>
      ) : (
        <div className="card">
          {wallet.error && <div className="msg err">{wallet.error}</div>}
          <ListHeader
            total={wallet.total}
            loaded={wallet.loaded}
            limit={wallet.limit}
            onLimitChange={wallet.setLimit}
          />
          {wallet.rows === null ? (
            <p className="muted">Loading…</p>
          ) : wallet.rows.length === 0 ? (
            <p className="muted">Nothing yet.</p>
          ) : (
            <>
              <div className="table-wrap">
                <table className="stack">
                  <thead>
                    <tr>
                      <th>Time</th>
                      <th>Type</th>
                      <th>Game</th>
                      <th className="num">Amount</th>
                      <th className="num">Balance after</th>
                    </tr>
                  </thead>
                  <tbody>
                    {wallet.rows.map((r) => {
                      const amt = BigInt(r.amount);
                      return (
                        <tr key={r.id}>
                          <td className="first muted small">{new Date(r.createdAt).toLocaleString()}</td>
                          <td data-label="Type">
                            <span className="tbadge">{activityLabel(r.type, r.amount)}</span>
                          </td>
                          <td data-label="Game">{gameName(r.game)}</td>
                          <td className={`num ${amt > 0n ? 'win-text' : 'lose-text'}`} data-label="Amount">
                            {formatSigned(amt)}
                          </td>
                          <td className="num" data-label="Balance after">{formatChips(r.balanceAfter)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <Pager offset={wallet.offset} limit={wallet.limit} total={wallet.total} onChange={wallet.setOffset} />
            </>
          )}
        </div>
      )}
    </>
  );
}