// WebSocket game client: one connection, auto-reconnect, session persistence.
import { useCallback, useEffect, useRef, useState } from 'react'
import { wsEndpoint } from './config.js'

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

const wsUrl = wsEndpoint

export function useGame() {
  const [room, setRoom] = useState(null)
  const [error, setError] = useState(null)
  const [kicked, setKicked] = useState(false)
  const [connected, setConnected] = useState(false)
  const wsRef = useRef(null)
  const queueRef = useRef([])
  const retryRef = useRef(0)

  // Stable for the app's lifetime — never changes identity mid-session
  const [playerId] = useState(getPlayerId)

  useEffect(() => {
    let cancelled = false

    function connect() {
      if (cancelled) return
      const ws = new WebSocket(wsUrl())
      wsRef.current = ws

      ws.onopen = () => {
        if (cancelled) return
        setConnected(true)
        retryRef.current = 0
        // Auto-rejoin a live session after refresh/reconnect
        const session = getSession()
        if (session) {
          ws.send(JSON.stringify({ action: 'rejoin', code: session.code, playerId }))
        }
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
        } else if (msg.type === 'error') {
          setError(msg.message)
        } else if (msg.type === 'kicked') {
          setKicked(true)
          setRoom(null)
          clearSession()
        } else if (msg.type === 'rejoinFailed') {
          clearSession()
        }
      }

      ws.onclose = () => {
        // Only the active socket may report disconnection and reconnect;
        // superseded sockets from effect re-runs must die silently.
        if (cancelled || wsRef.current !== ws) return
        setConnected(false)
        const delay = Math.min(1000 * 2 ** retryRef.current, 8000)
        retryRef.current++
        setTimeout(connect, delay)
      }
    }

    connect()
    return () => {
      cancelled = true
      wsRef.current?.close()
    }
  }, [playerId])

  const sendAction = useCallback((action, payload = {}) => {
    const msg = JSON.stringify({ action, playerId, ...payload })
    const ws = wsRef.current
    if (ws && ws.readyState === WebSocket.OPEN) ws.send(msg)
    else queueRef.current.push(msg)
  }, [playerId])

  const leaveRoom = useCallback(() => {
    sendAction('leave')
    clearSession()
    setRoom(null)
  }, [sendAction])

  const me = room?.players.find((p) => p.id === playerId) || null

  return {
    room, me, playerId, error, kicked, connected,
    setError, setKicked, setRoom, sendAction, leaveRoom,
  }
}
