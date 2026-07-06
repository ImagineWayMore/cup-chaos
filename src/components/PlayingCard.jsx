// A big playing card with a 3D flip. `card` null = face-down deck top.
export default function PlayingCard({ card, flipped, size = 'lg' }) {
  const sizes = {
    lg: 'w-56 h-80 sm:w-64 sm:h-92',
    sm: 'w-20 h-28',
  }
  const isRed = card?.suitColor === 'red'

  return (
    <div className={`card-scene ${sizes[size]}`}>
      <div className={`card-flipper relative h-full w-full ${flipped ? 'flipped' : ''}`}>
        {/* Face-down side */}
        <div className="card-face absolute inset-0 rounded-3xl border-2 border-neon-purple/60 bg-gradient-to-br from-panel-light to-panel glow-purple overflow-hidden">
          <div className="absolute inset-3 rounded-2xl border border-neon-purple/40 flex items-center justify-center">
            <div className="text-center select-none">
              <div className="text-6xl">👑</div>
              <div className="mt-2 text-lg font-black tracking-widest text-neon-purple">KING'S</div>
              <div className="text-lg font-black tracking-widest text-neon-pink">CUP</div>
            </div>
          </div>
        </div>
        {/* Face-up side */}
        <div className="card-face card-face-back absolute inset-0 rounded-3xl bg-white text-night overflow-hidden shadow-2xl">
          {card && (
            <div className="flex h-full flex-col p-4">
              <div className={`text-3xl font-black leading-none ${isRed ? 'text-rose-600' : 'text-slate-900'}`}>
                {card.rank}
                <div className="text-2xl">{card.suit}</div>
              </div>
              <div className={`flex flex-1 items-center justify-center text-8xl ${isRed ? 'text-rose-600' : 'text-slate-900'}`}>
                {card.suit}
              </div>
              <div className={`self-end rotate-180 text-3xl font-black leading-none ${isRed ? 'text-rose-600' : 'text-slate-900'}`}>
                {card.rank}
                <div className="text-2xl">{card.suit}</div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
