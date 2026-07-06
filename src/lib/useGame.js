// WebSocket game client: one room-scoped connection, auto-reconnect,
// session persistence. Rooms are created over HTTP (POST /api/rooms), then
// the socket connects to /ws?room=CODE — this maps 1:1 onto the Cloudflare
// Durable Object backend and the Node server alike.
import { useCallback, useEffect, useRef, useState } from 'react'
import { apiBase, wsEndpoint } from './config.js'

const PID_KEY = 'cupchaos_pid'
const SESSION_KEY = 'cupchaos_session'

export function getPlayerId() {
  let pid = localStorage.getItem(PID_KEY)
  if (!pid) {
    pid = crypto.randomUUID()
    localStorage.setItem(PID_KEY, pid)
  }
  return pid
}

export function saveSession(code, name) {
  localStorage.setItem(SESSION_KEY, JSON.stringify({ code, name, at: Date.now() }))
}

export function getSession() {
  try {
    const s = JSON.parse(localStorage.getItem(SESSION_KEY))
    // Sessions expire after 4 hours
    if (s && Date.now() - s.at < 4 * 60 * 60 * 1000) return s
  } catch {}
  return null
}

export function clearSession() {
  localStorage.removeItem(SESSION_KEY)
}

export function useGame() {
  const [room, setRoom] = useState(null)
  const [error, setError] = useState(null)
  const [kicked, setKicked] = useState(false)
  const [connected, setConnected] = useState(false)
  const wsRef = useRef(null)
  const queueRef = useRef([])
  const retryRef = useRef(0)
  // Generation counter: bumping it cancels any live socket + reconnect loop
  const genRef = useRef(0)
  // What to say on (re)connect: { code, hello }
  const targetRef = useRef(null)

  // Stable for the app's lifetime — never changes identity mid-session
  const [playerId] = useState(getPlayerId)

  const openRoom = useCallback((code, hello) => {
    genRef.current++
    const gen = genRef.current
    targetRef.current = { code, hello }
    retryRef.current = 0
    try { wsRef.current?.close() } catch {}

    function connect() {
      if (gen !== genRef.current) return
      const ws = new WebSocket(wsEndpoint(targetRef.current.code))
      wsRef.current = ws

      ws.onopen = () => {
        if (gen !== genRef.current) return
        setConnected(true)
        retryRef.current = 0
        ws.send(JSON.stringify({ ...targetRef.current.hello, playerId }))
        for (const msg of queueRef.current) ws.send(msg)
        queueRef.current = []
      }

      ws.onmessage = (event) => {
        if (wsRef.current !== ws) return // superseded socket — ignore
        let msg
        try { msg = JSON.parse(event.data) } catch { return }
        if (msg.type === 'state') {
          setRoom(msg.room)
          const me = msg.room.players.find((p) => p.id === playerId)
          saveSession(msg.room.code, me?.name)
          // After we're in, reconnects should rejoin rather than re-join
          targetRef.current = { code: msg.room.code, hello: { action: 'rejoin' } }
        } else if (msg.type === 'error') {
          setError(msg.message)
        } else if (msg.type === 'kicked') {
          genRef.current++ // stop reconnecting to a room we're kicked from
          setKicked(true)
          setRoom(null)
          clearSession()
        } else if (msg.type === 'rejoinFailed') {
          genRef.current++ // room is gone — stop the reconnect loop
          clearSession()
          setRoom(null)
        }
      }

      ws.onclose = () => {
        // Only the active socket may reconnect; superseded sockets die silently.
        if (gen !== genRef.current || wsRef.current !== ws) return
        setConnected(false)
        const delay = Math.min(1000 * 2 ** retryRef.current, 8000)
        retryRef.current++
        setTimeout(connect, delay)
      }
    }

    connect()
  }, [playerId])

  // Restore a live session on load (refresh mid-game, reopened PWA)
  useEffect(() => {
    const session = getSession()
    if (session?.code) openRoom(session.code, { action: 'rejoin' })
    return () => {
      genRef.current++
      wsRef.current?.close()
    }
  }, [openRoom])

  const createRoom = useCallback(async (name, mode) => {
    try {
      const res = await fetch(`${apiBase()}/api/rooms`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode, playerId, name }),
      })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const { code } = await res.json()
      openRoom(code, { action: 'rejoin' }) // host already exists in the room
    } catch {
      setError("Couldn't create a room — check your connection and try again.")
    }
  }, [playerId, openRoom])

  const joinRoom = useCallback((code, name) => {
    openRoom(code, { action: 'join', name })
  }, [openRoom])

  const sendAction = useCallback((action, payload = {}) => {
    const msg = JSON.stringify({ action, playerId, ...payload })
    const ws = wsRef.current
    if (ws && ws.readyState === WebSocket.OPEN) ws.send(msg)
    else queueRef.current.push(msg)
  }, [playerId])

  const leaveRoom = useCallback(() => {
    sendAction('leave')
    genRef.current++
    try { wsRef.current?.close() } catch {}
    clearSession()
    setRoom(null)
  }, [sendAction])

  const me = room?.players.find((p) => p.id === playerId) || null

  return {
    room, me, playerId, error, kicked, connected,
    setError, setKicked, setRoom, sendAction, createRoom, joinRoom, leaveRoom,
  }
}
