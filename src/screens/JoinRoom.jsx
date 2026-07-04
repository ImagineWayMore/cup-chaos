import { useState } from 'react'
import BigButton from '../components/BigButton.jsx'

export default function JoinRoom({ onJoin, onBack, initialCode, error }) {
  const [code, setCode] = useState(initialCode || '')
  const [name, setName] = useState('')

  function submit(e) {
    e.preventDefault()
    if (code.trim() && name.trim()) onJoin(code.trim().toUpperCase(), name.trim())
  }

  return (
    <div className="flex min-h-dvh flex-col px-6 py-8">
      <button onClick={onBack} className="self-start rounded-xl bg-panel-light px-4 py-2 font-bold text-white/70 active:scale-95">
        ← Back
      </button>
      <form onSubmit={submit} className="mx-auto mt-6 w-full max-w-sm flex-1 animate-slide-up">
        <h1 className="text-4xl font-black">Join a game 🚪</h1>

        <label className="mt-8 block">
          <span className="text-sm font-bold uppercase tracking-widest text-white/50">Room code</span>
          <input
            autoFocus={!initialCode}
            value={code}
            maxLength={6}
            onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
            placeholder="ABCD"
            autoCapitalize="characters"
            autoCorrect="off"
            className={`mt-2 w-full rounded-2xl bg-panel-light px-5 py-4 text-center text-4xl font-black tracking-[0.4em] uppercase outline-none ring-1 ring-white/15 placeholder:text-white/20 focus:ring-2 focus:ring-neon-cyan ${error ? 'animate-shake ring-2 ring-red-500' : ''}`}
          />
        </label>

        <label className="mt-5 block">
          <span className="text-sm font-bold uppercase tracking-widest text-white/50">Your name</span>
          <input
            autoFocus={!!initialCode}
            value={name}
            maxLength={20}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Sam"
            className="mt-2 w-full rounded-2xl bg-panel-light px-5 py-4 text-2xl font-bold outline-none ring-1 ring-white/15 placeholder:text-white/25 focus:ring-2 focus:ring-neon-cyan"
          />
        </label>

        {error && <p className="mt-3 font-bold text-red-400">⚠️ {error}</p>}

        <BigButton type="submit" variant="cyan" className="mt-8" disabled={!code.trim() || !name.trim()}>
          Join Room →
        </BigButton>

        <p className="mt-6 text-center text-sm text-white/40">
          Got an invite link or QR code? Just open it — the code fills in automatically.
        </p>
      </form>
    </div>
  )
}
