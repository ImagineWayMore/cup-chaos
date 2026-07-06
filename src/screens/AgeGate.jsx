import BigButton from '../components/BigButton.jsx'

export default function AgeGate({ onAccept }) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-6 py-10">
      <div className="w-full max-w-sm text-center animate-pop-in">
        <div className="text-7xl">🔞</div>
        <h1 className="mt-4 text-3xl font-black">Hold up!</h1>
        <p className="mt-4 rounded-2xl bg-panel-light/70 p-5 text-left text-white/80 leading-relaxed">
          <span className="font-black text-neon-gold">King's Cup is a 21+ party game</span> when
          played with alcohol.
          <br /><br />
          🚱 Never drink and drive.<br />
          💧 Pace yourself and drink water.<br />
          🙅 It's always OK to skip a drink.<br />
          ✨ Prefer zero alcohol? <span className="font-bold text-neon-cyan">Clean Mode</span> swaps
          every drinking rule for funny challenges.
        </p>
        <div className="mt-6 space-y-3">
          <BigButton variant="pink" onClick={() => onAccept(false)}>
            I'm 21+ — Let's Party 🎉
          </BigButton>
          <BigButton variant="cyan" onClick={() => onAccept(true)}>
            ✨ Play Clean Mode (no alcohol)
          </BigButton>
        </div>
        <p className="mt-4 text-xs text-white/40">Please drink responsibly. Know your limits.</p>
      </div>
    </div>
  )
}
