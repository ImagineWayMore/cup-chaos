import BigButton from '../components/BigButton.jsx'

export default function Home({ onHost, onJoin }) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-6 py-10">
      <div className="w-full max-w-sm text-center">
        <div className="animate-float text-8xl">🍻</div>
        <h1 className="mt-2 text-6xl font-black tracking-tight">
          <span className="text-neon-pink text-glow-pink">Cup</span>{' '}
          <span className="text-neon-cyan text-glow-cyan">Chaos</span>
        </h1>
        <p className="mt-3 text-xl font-semibold text-white/70">King's Cup made easy.</p>

        <div className="mt-12 space-y-4">
          <BigButton variant="pink" className="py-5 text-2xl" onClick={onHost}>
            🎉 Host Game
          </BigButton>
          <BigButton variant="cyan" className="py-5 text-2xl" onClick={onJoin}>
            🚪 Join Game
          </BigButton>
        </div>

        <p className="mt-8 text-sm font-semibold text-white/40">
          No account needed. Just vibes. ✌️
        </p>
      </div>
    </div>
  )
}
