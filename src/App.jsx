import { useEffect, useState } from 'react'
import { useGame, getSession, clearSession } from './lib/useGame.js'
import AgeGate from './screens/AgeGate.jsx'
import Home from './screens/Home.jsx'
import HostSetup from './screens/HostSetup.jsx'
import JoinRoom from './screens/JoinRoom.jsx'
import Lobby from './screens/Lobby.jsx'
import GameRoom from './screens/GameRoom.jsx'
import EndGame from './screens/EndGame.jsx'

const AGE_KEY = 'cupchaos_age_ok'

function ErrorToast({ message, onDone }) {
  useEffect(() => {
    const t = setTimeout(onDone, 3000)
    return () => clearTimeout(t)
  }, [message, onDone])
  return (
    <div className="fixed inset-x-0 bottom-24 z-[60] flex justify-center px-6 pointer-events-none">
      <div className="rounded-2xl bg-red-500/95 px-5 py-3 font-bold text-white shadow-xl animate-slide-up">
        ⚠️ {message}
      </div>
    </div>
  )
}

export default function App() {
  const game = useGame()
  const { room, me, error, kicked, setError, setKicked, sendAction, leaveRoom } = game

  const [ageOk, setAgeOk] = useState(() => !!localStorage.getItem(AGE_KEY))
  const [prefClean, setPrefClean] = useState(false)
  const [screen, setScreen] = useState('home') // home | host | join
  const [joinCode, setJoinCode] = useState(() => {
    const params = new URLSearchParams(location.search)
    return params.get('join')?.toUpperCase() || ''
  })

  // Arriving via invite link goes straight to the join screen. If the link
  // is for a different room than a leftover session, drop the old session —
  // otherwise the app would silently rejoin the previous game.
  useEffect(() => {
    if (!joinCode) return
    const session = getSession()
    if (!session || session.code !== joinCode) {
      clearSession()
      setScreen('join')
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Clear stale errors when switching screens
  useEffect(() => { setError(null) }, [screen, setError])

  function acceptAge(clean) {
    localStorage.setItem(AGE_KEY, '1')
    setAgeOk(true)
    setPrefClean(clean)
  }

  function hostGame(name, mode) {
    clearSession()
    sendAction('create', { name, mode })
  }

  function joinGame(code, name) {
    clearSession()
    sendAction('join', { code, name })
  }

  function leave() {
    leaveRoom()
    setScreen('home')
    setJoinCode('')
    history.replaceState(null, '', '/')
  }

  if (!ageOk) return <AgeGate onAccept={acceptAge} />

  if (kicked) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center px-8 text-center">
        <div className="text-6xl">🥾</div>
        <h1 className="mt-4 text-3xl font-black">You got kicked!</h1>
        <p className="mt-2 text-white/60 font-semibold">The host removed you from the room.</p>
        <button
          onClick={() => { setKicked(false); setScreen('home') }}
          className="mt-8 rounded-2xl bg-neon-pink px-8 py-4 text-xl font-black glow-pink active:scale-95"
        >
          Back Home
        </button>
      </div>
    )
  }

  if (room) {
    const props = { room, me, sendAction, onLeave: leave }
    const screenEl =
      room.status === 'lobby' ? <Lobby {...props} /> :
      room.status === 'active' ? <GameRoom {...props} /> :
      <EndGame {...props} />
    return (
      <>
        {screenEl}
        {error && <ErrorToast message={error} onDone={() => setError(null)} />}
      </>
    )
  }

  if (screen === 'host') {
    return <HostSetup onCreate={hostGame} onBack={() => setScreen('home')} defaultClean={prefClean} />
  }
  if (screen === 'join') {
    return <JoinRoom onJoin={joinGame} onBack={() => setScreen('home')} initialCode={joinCode} error={error} />
  }
  return <Home onHost={() => setScreen('host')} onJoin={() => setScreen('join')} />
}
