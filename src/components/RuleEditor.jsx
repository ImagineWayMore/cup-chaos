import { useState } from 'react'
import BigButton from './BigButton.jsx'

const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K']
const CUSTOM_DECK_KEY = 'cupchaos_custom_deck'

export const PRESET_CHIPS = [
  { key: 'classic', label: 'Classic', emoji: '👑' },
  { key: 'wild', label: 'Wild Party', emoji: '🔥' },
  { key: 'funny', label: 'Funny Challenges', emoji: '🤪' },
  { key: 'clean', label: 'Clean Mode', emoji: '✨' },
  { key: 'couples', label: 'Couples / Friends', emoji: '💜' },
]

export const LOCKED_PACKS = [
  { label: 'College Pack', emoji: '🎓' },
  { label: 'Dare Pack', emoji: '😈' },
  { label: 'Truth Questions', emoji: '🤫' },
  { label: 'Theme Packs', emoji: '🎨' },
]

export function getSavedCustomDeck() {
  try { return JSON.parse(localStorage.getItem(CUSTOM_DECK_KEY)) } catch { return null }
}

export default function RuleEditor({ room, sendAction, onClose }) {
  const [rules, setRules] = useState(() => JSON.parse(JSON.stringify(room.rules)))
  const [openRank, setOpenRank] = useState(null)
  const [savedMsg, setSavedMsg] = useState(false)
  const hasSavedDeck = !!getSavedCustomDeck()

  function update(rank, field, value) {
    setRules((r) => ({ ...r, [rank]: { ...r[rank], [field]: value } }))
  }

  function applyPreset(key) {
    sendAction('applyPreset', { preset: key })
    onClose()
  }

  function loadSavedDeck() {
    const saved = getSavedCustomDeck()
    if (saved) setRules(saved)
  }

  function saveAndApply(alsoSaveLocal) {
    if (alsoSaveLocal) {
      localStorage.setItem(CUSTOM_DECK_KEY, JSON.stringify(rules))
      setSavedMsg(true)
      setTimeout(() => setSavedMsg(false), 1500)
    }
    sendAction('updateRules', { rules })
    onClose()
  }

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-night">
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
        <h2 className="text-xl font-black">✏️ Edit Rules</h2>
        <button onClick={onClose} className="rounded-xl bg-panel-light px-4 py-2 font-bold active:scale-95">
          Cancel
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-4 pb-40 pt-4">
        <div className="mb-1 text-xs font-bold uppercase tracking-widest text-white/50">Presets</div>
        <div className="mb-4 flex flex-wrap gap-2">
          {PRESET_CHIPS.map((p) => (
            <button
              key={p.key}
              onClick={() => applyPreset(p.key)}
              className={`rounded-full px-4 py-2 text-sm font-bold transition active:scale-95
                ${room.presetKey === p.key ? 'bg-neon-purple text-white glow-purple' : 'bg-panel-light border border-white/15'}`}
            >
              {p.emoji} {p.label}
            </button>
          ))}
          {hasSavedDeck && (
            <button
              onClick={loadSavedDeck}
              className="rounded-full bg-panel-light px-4 py-2 text-sm font-bold border border-neon-lime/40 text-neon-lime active:scale-95"
            >
              💾 My Custom Deck
            </button>
          )}
        </div>

        <div className="mb-4 flex flex-wrap gap-2">
          {LOCKED_PACKS.map((p) => (
            <span key={p.label} className="rounded-full bg-panel px-4 py-2 text-sm font-bold text-white/30 border border-white/5">
              🔒 {p.emoji} {p.label} <span className="text-[10px] uppercase">soon</span>
            </span>
          ))}
        </div>

        <div className="mb-2 text-xs font-bold uppercase tracking-widest text-white/50">Cards — tap to edit</div>
        <ul className="space-y-2">
          {RANKS.map((rank) => {
            const r = rules[rank]
            const open = openRank === rank
            return (
              <li key={rank} className="overflow-hidden rounded-2xl bg-panel-light/70">
                <button
                  onClick={() => setOpenRank(open ? null : rank)}
                  className="flex w-full items-center gap-3 px-4 py-3 text-left"
                >
                  <span className="flex h-10 w-8 items-center justify-center rounded-lg bg-white text-lg font-black text-night">
                    {rank}
                  </span>
                  <span className="flex-1">
                    <span className="block font-bold">{r.title}</span>
                    <span className="block truncate text-xs text-white/50">{r.description}</span>
                  </span>
                  <span className="text-xl">{r.type === 'drink' ? '🍺' : '🎯'}</span>
                </button>
                {open && (
                  <div className="space-y-3 border-t border-white/10 px-4 py-4 animate-slide-up">
                    <label className="block">
                      <span className="text-xs font-bold uppercase tracking-wider text-white/50">Rule title</span>
                      <input
                        value={r.title}
                        maxLength={40}
                        onChange={(e) => update(rank, 'title', e.target.value)}
                        className="mt-1 w-full rounded-xl bg-night px-4 py-3 text-lg font-bold outline-none ring-1 ring-white/15 focus:ring-neon-cyan"
                      />
                    </label>
                    <label className="block">
                      <span className="text-xs font-bold uppercase tracking-wider text-white/50">What happens</span>
                      <textarea
                        value={r.description}
                        maxLength={280}
                        rows={3}
                        onChange={(e) => update(rank, 'description', e.target.value)}
                        className="mt-1 w-full rounded-xl bg-night px-4 py-3 outline-none ring-1 ring-white/15 focus:ring-neon-cyan"
                      />
                    </label>
                    <div className="flex gap-2">
                      <button
                        onClick={() => update(rank, 'type', 'drink')}
                        className={`flex-1 rounded-xl px-3 py-3 font-bold transition active:scale-95
                          ${r.type === 'drink' ? 'bg-neon-pink text-white' : 'bg-night border border-white/15'}`}
                      >
                        🍺 Drinking rule
                      </button>
                      <button
                        onClick={() => update(rank, 'type', 'challenge')}
                        className={`flex-1 rounded-xl px-3 py-3 font-bold transition active:scale-95
                          ${r.type === 'challenge' ? 'bg-neon-cyan text-night' : 'bg-night border border-white/15'}`}
                      >
                        🎯 Challenge rule
                      </button>
                    </div>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      </div>

      <div className="absolute inset-x-0 bottom-0 space-y-2 border-t border-white/10 bg-night/95 p-4 pb-safe backdrop-blur">
        <BigButton variant="cyan" onClick={() => saveAndApply(false)}>Apply Rules</BigButton>
        <BigButton variant="ghost" className="text-base py-3" onClick={() => saveAndApply(true)}>
          {savedMsg ? '✅ Saved!' : '💾 Save as Custom Deck & Apply'}
        </BigButton>
      </div>
    </div>
  )
}
