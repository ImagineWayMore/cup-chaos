import { useState } from 'react'
import BigButton from '../components/BigButton.jsx'

const MODES = [
  { key: 'classic', emoji: '👑', title: 'Classic King\'s Cup', desc: 'The rules everyone knows. 🍺' },
  { key: 'custom', emoji: '✏️', title: 'Custom Rules', desc: 'Start from Classic, edit every card.' },
  { key: 'clean', emoji: '✨', title: 'Clean Mode', desc: 'Zero alcohol — dares, challenges & laughs.' },
]

export default function HostSetup({ onCreate, onBack, defaultClean }) {
  const [name, setName] = useState('')
  const [mode, setMode] = useState(defaultClean ? 'clean' : 'classic')

  function submit(e) {
    e.preventDefault()
    if (name.trim()) onCreate(name.trim(), mode)
  }

  return (
    <div className="flex min-h-dvh flex-col px-6 py-8">
      <button onClick={onBack} className="self-start rounded-xl bg-panel-light px-4 py-2 font-bold text-white/70 active:scale-95">
        ← Back
      </button>
      <form onSubmit={submit} className="mx-auto mt-6 w-full max-w-sm flex-1 animate-slide-up">
        <h1 className="text-4xl font-black">Host a game 🎉</h1>

        <label className="mt-8 block">
          <span className="text-sm font-bold uppercase tracking-widest text-white/50">Your name</span>
          <input
            autoFocus
            value={name}
            maxLength={20}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Gabe"
            className="mt-2 w-full rounded-2xl bg-panel-light px-5 py-4 text-2xl font-bold outline-none ring-1 ring-white/15 placeholder:text-white/25 focus:ring-2 focus:ring-neon-pink"
          />
        </label>

        <div className="mt-6">
          <span className="text-sm font-bold uppercase tracking-widest text-white/50">Game mode</span>
          <div className="mt-2 space-y-2">
            {MODES.map((m) => (
              <button
                type="button"
                key={m.key}
                onClick={() => setMode(m.key)}
                className={`flex w-full items-center gap-4 rounded-2xl px-4 py-4 text-left transition active:scale-[0.98]
                  ${mode === m.key ? 'bg-neon-purple/25 ring-2 ring-neon-purple' : 'bg-panel-light/70 ring-1 ring-white/10'}`}
              >
                <span className="text-3xl">{m.emoji}</span>
                <span>
                  <span className="block text-lg font-black">{m.title}</span>
                  <span className="block text-sm text-white/60">{m.desc}</span>
                </span>
              </button>
            ))}
          </div>
        </div>

        <BigButton type="submit" variant="pink" className="mt-8" disabled={!name.trim()}>
          Create Room →
        </BigButton>
      </form>
    </div>
  )
}
