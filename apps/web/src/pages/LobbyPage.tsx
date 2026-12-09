import GameTiles from '../components/GameTiles';
import PageHeader from '../components/PageHeader';

export default function LobbyPage() {
  return (
    <>
      <PageHeader title="Games" subtitle="Every round is provably fair, and you can verify it yourself." />
      <GameTiles />
    </>
  );
}