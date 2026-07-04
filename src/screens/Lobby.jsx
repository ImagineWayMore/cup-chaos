import { useState } from 'react'
import BigButton from '../components/BigButton.jsx'
import PlayerList from '../components/PlayerList.jsx'
import QRInvite from '../components/QRInvite.jsx'
import RuleEditor, { PRESET_CHIPS } from '../components/RuleEditor.jsx'

const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K']

export default function Lobby({ room, me, sendAction, onLeave }) {
  const [editing, setEditing] = useState(false)
  const [showRules, setShowRules] = useState(false)
  const isHost = me?.isHost
  const preset = PRESET_CHIPS.find((p) => p.key === room.presetKey)
  const modeLabel = preset ? `${preset.emoji} ${preset.label}` : '✏️ Custom Rules'

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-5 py-6 pb-36">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-black">Lobby</h1>
        <button onClick={onLeave} className="rounded-xl bg-panel-light px-3 py-2 text-sm font-bold text-white/60 active:scale-95">
          Leave
        </button>
      </div>

      <div className="mt-4 rounded-3xl bg-panel/80 p-5 animate-pop-in">
        <QRInvite code={room.code} />
      </div>

      <div className="mt-4 rounded-3xl bg-panel/80 p-5">
        <div className="flex items-center justify-between">
          <h2 className="font-black text-white/70 uppercase tracking-widest text-sm">
            Players ({room.players.length})
          </h2>
          {!isHost && (
            <button
              onClick={() => sendAction('ready', { isReady: !me.isReady })}
              className={`rounded-full px-4 py-1.5 text-sm font-black transition active:scale-95
                ${me?.isReady ? 'bg-neon-lime text-night' : 'bg-panel-light border border-white/20'}`}
            >
              {me?.isReady ? "✅ I'm ready!" : "Tap when ready"}
            </button>
          )}
        </div>
        <div className="mt-3">
          <PlayerList
            room={room}
            me={me}
            isHost={isHost}
            onKick={(id) => sendAction('kick', { targetId: id })}
          />
        </div>
      </div>

      <div className="mt-4 rounded-3xl bg-panel/80 p-5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-black text-white/70 uppercase tracking-widest text-sm">House Rules</h2>
            <p className="mt-1 font-bold text-neon-purple">{modeLabel}</p>
          </div>
          {isHost && (
            <button
              onClick={() => setEditing(true)}
              className="rounded-xl bg-panel-light px-4 py-2.5 font-bold border border-white/15 active:scale-95"
            >
              ✏️ Edit
            </button>
          )}
        </div>
        <button
          onClick={() => setShowRules(!showRules)}
          className="mt-3 text-sm font-bold text-neon-cyan active:opacity-70"
        >
          {showRules ? '▲ Hide card rules' : '▼ Show card rules'}
        </button>
        {showRules && (
          <ul className="mt-3 space-y-1.5 animate-slide-up">
            {RANKS.map((rank) => (
              <li key={rank} className="flex gap-3 rounded-xl bg-panel-light/60 px-3 py-2 text-sm">
                <span className="w-7 shrink-0 font-black text-neon-gold">{rank}</span>
                <span>
                  <span className="font-bold">{room.rules[rank].title}</span>
                  <span className="text-white/60"> — {room.rules[rank].description}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="fixed inset-x-0 bottom-0 border-t border-white/10 bg-night/95 p-4 pb-safe backdrop-blur">
        <div className="mx-auto max-w-md">
          {isHost ? (
            <BigButton
              variant="pink"
              onClick={() => sendAction('start')}
              disabled={room.players.length < 1}
            >
              🚀 Start Game
              {room.players.length === 1 && <span className="block text-xs font-bold opacity-70">(more fun with friends — share the code!)</span>}
            </BigButton>
          ) : (
            <div className="rounded-2xl bg-panel-light px-6 py-4 text-center text-lg font-bold text-white/60 animate-glow-pulse">
              Waiting for host to start… 🕺
            </div>
          )}
        </div>
      </div>

      {editing && <RuleEditor room={room} sendAction={sendAction} onClose={() => setEditing(false)} />}
    </div>
  )
}
