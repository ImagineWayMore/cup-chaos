function initials(name) {
  return name.trim().split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase()
}

export function Avatar({ player, size = 'md', ring }) {
  const sizes = { sm: 'h-8 w-8 text-xs', md: 'h-11 w-11 text-sm', lg: 'h-16 w-16 text-xl' }
  return (
    <div
      className={`flex items-center justify-center rounded-full font-black text-night shrink-0
        ${sizes[size]} ${ring ? 'ring-4 ring-white/80' : ''} ${player.connected === false ? 'opacity-40' : ''}`}
      style={{ backgroundColor: player.avatarColor }}
    >
      {initials(player.name)}
    </div>
  )
}

export default function PlayerList({ room, me, isHost, onKick, onPenalty, showPenalties }) {
  const currentId = room.status === 'active' ? room.players[room.currentTurnIndex]?.id : null

  return (
    <ul className="space-y-2">
      {room.players.map((p) => (
        <li
          key={p.id}
          className={`flex items-center gap-3 rounded-2xl px-3 py-2.5 transition
            ${p.id === currentId ? 'bg-neon-pink/20 ring-2 ring-neon-pink' : 'bg-panel-light/70'}`}
        >
          <Avatar player={p} ring={p.id === currentId} />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className={`truncate text-lg font-bold ${p.connected === false ? 'text-white/40' : ''}`}>
                {p.name}{p.id === me?.id && <span className="text-white/50 font-semibold"> (you)</span>}
              </span>
              {p.isHost && (
                <span className="rounded-full bg-neon-gold px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-night">
                  Host
                </span>
              )}
            </div>
            <div className="text-xs text-white/50">
              {p.connected === false
                ? 'disconnected'
                : room.status === 'lobby'
                  ? (p.isReady ? '✅ ready' : 'not ready yet')
                  : `${p.cardsDrawn} cards${showPenalties ? ` · ${p.penalties} pts` : ''}`}
            </div>
          </div>
          {showPenalties && isHost && (
            <button
              onClick={() => onPenalty(p.id)}
              className="rounded-xl bg-panel px-3 py-2 text-sm font-black text-neon-lime active:scale-95"
              title="Add penalty point"
            >
              +1
            </button>
          )}
          {isHost && !p.isHost && (
            <button
              onClick={() => onKick(p.id)}
              className="rounded-xl bg-panel px-3 py-2 text-sm font-bold text-white/50 active:scale-95"
              title="Kick player"
            >
              ✕
            </button>
          )}
        </li>
      ))}
    </ul>
  )
}
