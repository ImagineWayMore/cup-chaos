import { useEffect, useRef, useState } from 'react'
import confetti from 'canvas-confetti'
import BigButton from '../components/BigButton.jsx'
import PlayingCard from '../components/PlayingCard.jsx'
import PlayerList, { Avatar } from '../components/PlayerList.jsx'
import {
  playFlip, playKing, playFinalKing, playTurn, vibrate,
  soundOn, setSoundOn, vibeOn, setVibeOn,
} from '../lib/sounds.js'

export default function GameRoom({ room, me, sendAction, onLeave }) {
  const [showPlayers, setShowPlayers] = useState(false)
  const [sound, setSound] = useState(soundOn())
  const [vibe, setVibe] = useState(vibeOn())
  const [finalKingSeen, setFinalKingSeen] = useState(false)
  const prevCardRef = useRef(null)
  const prevTurnRef = useRef(null)

  const isHost = me?.isHost
  const currentPlayer = room.players[room.currentTurnIndex]
  const myTurn = currentPlayer?.id === me?.id
  const card = room.currentCard
  const rule = card ? room.rules[card.rank] : null

  // React to a newly drawn card: sounds, haptics, confetti
  useEffect(() => {
    const prev = prevCardRef.current
    prevCardRef.current = card
    if (!card || prev) return
    vibrate(card.rank === 'K' ? [60, 40, 120] : 40)
    playFlip()
    if (card.rank === 'K') {
      if (card.isFinalKing) {
        playFinalKing()
        const end = Date.now() + 1800
        ;(function frame() {
          confetti({ particleCount: 8, spread: 100, startVelocity: 45, origin: { x: Math.random(), y: -0.1 }, colors: ['#ffd24d', '#ff2d78', '#2de2ff', '#a855f7'] })
          if (Date.now() < end) requestAnimationFrame(frame)
        })()
      } else {
        setTimeout(() => playKing(), 350)
        confetti({ particleCount: 90, spread: 75, origin: { y: 0.6 }, colors: ['#ffd24d', '#ff2d78', '#2de2ff'] })
      }
    }
  }, [card])

  // Ping when it becomes your turn
  useEffect(() => {
    if (prevTurnRef.current !== currentPlayer?.id && myTurn && !card) {
      playTurn()
      vibrate([40, 60, 40])
    }
    prevTurnRef.current = currentPlayer?.id
  }, [currentPlayer?.id, myTurn, card])

  // Reset final-king overlay dismissal per card
  useEffect(() => {
    if (!card?.isFinalKing) setFinalKingSeen(false)
  }, [card])

  // Strict turns: only the current player acts. The host may only skip
  // the turn of a player who has disconnected.
  const currentOffline = currentPlayer?.connected === false
  const canNext = myTurn || (isHost && currentOffline)

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-5 py-4">
      {/* Top bar */}
      <div className="flex items-center justify-between gap-2">
        <div className="rounded-xl bg-panel-light px-3 py-1.5 text-sm font-black tracking-widest text-neon-cyan">
          {room.code}
        </div>
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => { setSoundOn(!sound); setSound(!sound) }}
            className="rounded-xl bg-panel-light px-3 py-1.5 text-lg active:scale-95"
            title="Sound effects"
          >
            {sound ? '🔊' : '🔇'}
          </button>
          <button
            onClick={() => { setVibeOn(!vibe); setVibe(!vibe) }}
            className="rounded-xl bg-panel-light px-3 py-1.5 text-lg active:scale-95"
            title="Vibration"
          >
            {vibe ? '📳' : '📴'}
          </button>
          <button
            onClick={() => setShowPlayers(true)}
            className="rounded-xl bg-panel-light px-3 py-1.5 text-sm font-bold active:scale-95"
          >
            👥 {room.players.length}
          </button>
        </div>
      </div>

      {/* Deck counters */}
      <div className="mt-3 flex justify-center gap-3 text-sm font-bold text-white/50">
        <span>🂠 {room.deckCount} left</span>
        <span>·</span>
        <span>🗑 {room.discardCount + (card ? 1 : 0)} drawn</span>
        <span>·</span>
        <span className="text-neon-gold">👑 {room.kingsDrawn}/4 kings</span>
      </div>

      {/* Current player banner */}
      <div className={`mt-4 rounded-3xl px-5 py-4 text-center animate-pop-in ${myTurn ? 'bg-neon-pink/20 ring-2 ring-neon-pink glow-pink' : 'bg-panel/80'}`} key={currentPlayer?.id}>
        {myTurn ? (
          <div className="text-3xl font-black text-neon-pink text-glow-pink">🎯 YOUR TURN!</div>
        ) : (
          <div className="flex items-center justify-center gap-3">
            {currentPlayer && <Avatar player={currentPlayer} />}
            <div className="text-left">
              <div className="text-xs font-bold uppercase tracking-widest text-white/50">Now drawing</div>
              <div className="text-2xl font-black">
                {currentPlayer?.name}
                {currentOffline && <span className="ml-2 text-sm font-bold text-white/40">📴 offline</span>}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Card area */}
      <div className="mt-5 flex flex-1 flex-col items-center justify-center">
        <PlayingCard card={card} flipped={!!card} />

        {rule && (
          <div className="mt-5 w-full rounded-3xl bg-panel/90 p-5 text-center animate-slide-up" key={`${card.rank}${card.suit}`}>
            <div className="text-xs font-bold uppercase tracking-widest text-white/50">
              {card.displayName} · drawn by {card.drawnBy?.name}
            </div>
            <div className="mt-1 text-4xl font-black text-neon-gold text-glow-gold">
              {rule.title} {rule.type === 'drink' ? '🍺' : '🎯'}
            </div>
            <p className="mt-2 text-lg font-semibold leading-snug text-white/90">{rule.description}</p>
            {card.rank === 'K' && !card.isFinalKing && (
              <p className="mt-2 text-sm font-black text-neon-gold">King #{card.kingNumber} of 4 👑</p>
            )}
          </div>
        )}

        {!card && !myTurn && (
          <p className="mt-6 text-center font-bold text-white/40 animate-glow-pulse">
            Waiting for {currentPlayer?.name} to draw…
          </p>
        )}
      </div>

      {/* Action buttons */}
      <div className="mt-5 pb-safe space-y-2">
        {!card ? (
          isHost && currentOffline ? (
            <BigButton
              variant="gold"
              className="py-6 text-2xl"
              onClick={() => sendAction('next')}
            >
              ⏭ Skip {currentPlayer?.name} (offline)
            </BigButton>
          ) : (
            <BigButton
              variant="pink"
              className="py-6 text-3xl"
              onClick={() => sendAction('draw')}
              disabled={!myTurn}
            >
              {myTurn ? '🃏 Draw Card' : `🃏 ${currentPlayer?.name}'s draw`}
            </BigButton>
          )
        ) : (
          <BigButton
            variant="cyan"
            className="py-6 text-2xl"
            onClick={() => sendAction('next')}
            disabled={!canNext}
          >
            Next Player →
          </BigButton>
        )}
        {isHost && (
          <div className="flex gap-2">
            <button onClick={() => { if (confirm('End the game for everyone?')) sendAction('endGame') }} className="flex-1 rounded-xl bg-panel-light px-3 py-2.5 text-sm font-bold text-white/60 active:scale-95">
              🏁 End Game
            </button>
            <button onClick={() => { if (confirm('Reset the room back to the lobby?')) sendAction('backToLobby') }} className="flex-1 rounded-xl bg-panel-light px-3 py-2.5 text-sm font-bold text-white/60 active:scale-95">
              🔄 Reset
            </button>
          </div>
        )}
      </div>

      {/* Final King takeover */}
      {card?.isFinalKing && !finalKingSeen && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-night/95 px-8 text-center backdrop-blur animate-pop-in">
          <div className="text-8xl animate-float">👑</div>
          <h2 className="mt-4 text-5xl font-black text-neon-gold text-glow-gold">FINAL KING!</h2>
          <div className="mt-6 flex items-center gap-3 rounded-2xl bg-panel-light px-6 py-4">
            {card.drawnBy && <Avatar player={{ ...card.drawnBy, connected: true }} size="lg" />}
            <div className="text-left">
              <div className="text-2xl font-black">{card.drawnBy?.name}</div>
              <div className="font-bold text-white/60">drew the 4th King!</div>
            </div>
          </div>
          <p className="mt-6 max-w-xs text-xl font-bold text-white/90">{room.rules.K.description}</p>
          <BigButton variant="gold" className="mt-8 max-w-xs" onClick={() => setFinalKingSeen(true)}>
            😱 Let's see it!
          </BigButton>
        </div>
      )}

      {/* Players drawer */}
      {showPlayers && (
        <div className="fixed inset-0 z-40 flex flex-col justify-end bg-black/60" onClick={() => setShowPlayers(false)}>
          <div className="max-h-[75dvh] overflow-y-auto rounded-t-3xl bg-panel p-5 pb-safe animate-slide-up" onClick={(e) => e.stopPropagation()}>
            <div className="mx-auto mb-4 h-1.5 w-12 rounded-full bg-white/20" />
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-black">Players</h2>
              <span className="text-xs font-bold text-white/40">{isHost ? 'tap +1 for failed challenges' : ''}</span>
            </div>
            <div className="mt-3">
              <PlayerList
                room={room}
                me={me}
                isHost={isHost}
                showPenalties
                onKick={(id) => sendAction('kick', { targetId: id })}
                onPenalty={(id) => sendAction('addPenalty', { targetId: id })}
              />
            </div>
            <button onClick={onLeave} className="mt-4 w-full rounded-xl bg-panel-light px-4 py-3 font-bold text-white/50 active:scale-95">
              🚪 Leave game
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
