import { useEffect } from 'react'
import confetti from 'canvas-confetti'
import BigButton from '../components/BigButton.jsx'

function StatRow({ emoji, label, value, highlight }) {
  return (
    <div className={`flex items-center gap-4 rounded-2xl px-5 py-4 ${highlight ? 'bg-neon-gold/15 ring-1 ring-neon-gold/50' : 'bg-panel-light/70'}`}>
      <span className="text-3xl">{emoji}</span>
      <div className="flex-1">
        <div className="text-xs font-bold uppercase tracking-widest text-white/50">{label}</div>
        <div className={`text-xl font-black ${highlight ? 'text-neon-gold' : ''}`}>{value}</div>
      </div>
    </div>
  )
}

export default function EndGame({ room, me, sendAction, onLeave }) {
  const stats = room.stats
  const isHost = me?.isHost

  useEffect(() => {
    confetti({ particleCount: 120, spread: 90, origin: { y: 0.5 }, colors: ['#ffd24d', '#ff2d78', '#2de2ff', '#a855f7'] })
  }, [])

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-6 py-10">
      <div className="text-center animate-pop-in">
        <div className="text-7xl">🏆</div>
        <h1 className="mt-3 text-5xl font-black text-neon-pink text-glow-pink">Game Over!</h1>
        <p className="mt-2 font-bold text-white/60">What a mess. Beautiful. 🍻</p>
      </div>

      {stats && (
        <div className="mt-8 space-y-3 animate-slide-up">
          {stats.finalKing && (
            <StatRow emoji="👑" label="Final King" value={`${stats.finalKing.name} — drank the cup!`} highlight />
          )}
          {stats.mostCards && (
            <StatRow emoji="🃏" label="Most cards drawn" value={`${stats.mostCards.name} (${stats.mostCards.count})`} />
          )}
          <StatRow emoji="🤴" label="Kings drawn" value={`${stats.kingsDrawn} of 4`} />
          <StatRow emoji="📜" label="Rules created" value={stats.rulesCreated} />
          {stats.mostPenalties && (
            <StatRow emoji="😅" label="Most failed challenges" value={`${stats.mostPenalties.name} (${stats.mostPenalties.count} pts)`} />
          )}
          <StatRow emoji="🂠" label="Total cards played" value={stats.totalDrawn} />
        </div>
      )}

      <div className="mt-10 space-y-3">
        {isHost ? (
          <>
            <BigButton variant="pink" onClick={() => sendAction('playAgain')}>
              🔁 Play Again
            </BigButton>
            <BigButton variant="ghost" onClick={onLeave}>
              🆕 New Room
            </BigButton>
          </>
        ) : (
          <>
            <div className="rounded-2xl bg-panel-light px-6 py-4 text-center font-bold text-white/60 animate-glow-pulse">
              Waiting for the host to restart…
            </div>
            <BigButton variant="ghost" onClick={onLeave}>
              🚪 Leave
            </BigButton>
          </>
        )}
      </div>
      <p className="mt-6 text-center text-xs text-white/30">💧 Hydrate. Get home safe. 💜</p>
    </div>
  )
}
