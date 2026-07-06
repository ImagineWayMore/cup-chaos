// King's Cup — Node room server (local dev, LAN parties via the Cloudflare
// tunnel, and Render). Express serves the built client; ws handles real-time
// sync. Rooms live in memory. Game rules live in roomLogic.js, shared
// verbatim with the Cloudflare Durable Object backend (worker/).
import express from 'express'
import { createServer } from 'http'
import { WebSocketServer } from 'ws'
import path from 'path'
import fs from 'fs'
import os from 'os'
import { fileURLToPath } from 'url'
import * as logic from './roomLogic.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const PORT = process.env.PORT || 3004

const app = express()
const httpServer = createServer(app)
const wss = new WebSocketServer({ server: httpServer, path: '/ws' })

/** rooms: code -> room. room.sockets: playerId -> ws (transport-only field) */
const rooms = new Map()

// The machine's LAN IP, so invite links/QR codes work for phones on the
// same Wi-Fi even when the host browses via localhost.
function lanIp() {
  const candidates = []
  for (const ifaces of Object.values(os.networkInterfaces())) {
    for (const iface of ifaces || []) {
      if (iface.family === 'IPv4' && !iface.internal) candidates.push(iface.address)
    }
  }
  const privateRe = /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/
  return candidates.find((a) => privateRe.test(a)) || candidates[0] || null
}

app.get('/api/lan-url', (_req, res) => res.json({ ip: lanIp() }))

// Health check for deploy probes
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, rooms: rooms.size, uptime: Math.round(process.uptime()) })
})

// Create a room (host included) — the client then opens /ws?room=CODE
app.post('/api/rooms', express.json(), (req, res) => {
  const { mode, playerId, name } = req.body || {}
  if (!playerId || !name) return res.status(400).json({ error: 'Missing name.' })
  let code = logic.randomCode()
  for (let tries = 0; rooms.has(code) && tries < 50; tries++) code = logic.randomCode()
  if (rooms.has(code)) code = logic.randomCode(6)
  const room = logic.newRoom(code, mode)
  logic.addPlayer(room, { id: String(playerId), name }, true)
  logic.markConnected(room, String(playerId), false) // connected once the ws attaches
  room.sockets = new Map()
  rooms.set(code, room)
  res.json({ code })
})

// Serve the built client in production
const distDir = path.join(__dirname, '..', 'dist')
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir))
  app.get(/^(?!\/ws|\/api).*/, (_req, res) => res.sendFile(path.join(distDir, 'index.html')))
}

function send(ws, msg) {
  if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(msg))
}

function broadcast(room) {
  room.updatedAt = Date.now()
  const payload = logic.publicRoom(room)
  for (const [pid, ws] of room.sockets) {
    send(ws, { type: 'state', room: payload, yourId: pid })
  }
}

function attach(ws, room, playerId) {
  const old = room.sockets.get(playerId)
  if (old && old !== ws) { try { old.close() } catch {} }
  room.sockets.set(playerId, ws)
  ws.playerId = playerId
}

wss.on('connection', (ws, req) => {
  ws.isAlive = true
  ws.on('pong', () => { ws.isAlive = true })
  const params = new URL(req.url, 'http://localhost').searchParams
  ws.roomCode = String(params.get('room') || '').toUpperCase().trim()

  ws.on('message', (data) => {
    let msg
    try { msg = JSON.parse(data.toString()) } catch { return }
    const room = rooms.get(ws.roomCode)
    const playerId = String(msg.playerId || ws.playerId || '')

    if (msg.action === 'join') {
      if (!room) return send(ws, { type: 'error', message: `Room ${ws.roomCode || '?'} not found. Double-check the code!` })
      const r = logic.addPlayer(room, { id: playerId, name: msg.name })
      if (r.error) return send(ws, { type: 'error', message: r.error })
      attach(ws, room, playerId)
      return broadcast(room)
    }
    if (msg.action === 'rejoin') {
      if (!room || !logic.getPlayer(room, playerId)) return send(ws, { type: 'rejoinFailed' })
      logic.markConnected(room, playerId, true)
      attach(ws, room, playerId)
      return broadcast(room)
    }

    // Everything else requires an attached player in this room
    const player = room && ws.playerId ? logic.getPlayer(room, ws.playerId) : null
    if (!room || !player) return send(ws, { type: 'error', message: 'You are not in a room.' })

    let result
    switch (msg.action) {
      case 'ready': result = logic.setReady(room, player.id, msg.isReady); break
      case 'updateRules': result = logic.setRules(room, player.id, msg.rules); break
      case 'applyPreset': result = logic.applyPresetTo(room, player.id, msg.preset); break
      case 'start': result = logic.startGame(room, player.id); break
      case 'draw': result = logic.drawCard(room, player.id); break
      case 'next': result = logic.nextTurn(room, player.id); break
      case 'addPenalty': result = logic.addPenalty(room, player.id, msg.targetId, msg.delta); break
      case 'endGame': result = logic.endGameNow(room, player.id); break
      case 'playAgain': result = logic.playAgain(room, player.id); break
      case 'backToLobby': result = logic.backToLobby(room, player.id); break
      case 'kick': {
        result = logic.kickPlayer(room, player.id, msg.targetId)
        if (result.kicked) {
          const kickedWs = room.sockets.get(result.kicked.id)
          if (kickedWs) {
            send(kickedWs, { type: 'kicked' })
            room.sockets.delete(result.kicked.id)
            kickedWs.playerId = null
          }
        }
        break
      }
      case 'leave': {
        result = logic.removePlayer(room, player.id)
        room.sockets.delete(player.id)
        ws.playerId = null
        break
      }
      default: return
    }
    if (result?.error) return send(ws, { type: 'error', message: result.error })
    broadcast(room)
  })

  ws.on('close', () => {
    const room = rooms.get(ws.roomCode)
    if (!room || !ws.playerId) return
    if (room.sockets.get(ws.playerId) === ws) {
      room.sockets.delete(ws.playerId)
      logic.markConnected(room, ws.playerId, false)
      broadcast(room)
    }
  })
})

// Heartbeat: drop dead sockets so `connected` flags stay honest
setInterval(() => {
  for (const ws of wss.clients) {
    if (!ws.isAlive) { ws.terminate(); continue }
    ws.isAlive = false
    ws.ping()
  }
}, 30_000)

// Garbage-collect rooms with no connected players after 2 hours idle
setInterval(() => {
  const now = Date.now()
  for (const [code, room] of rooms) {
    if (room.sockets.size === 0 && now - room.updatedAt > 2 * 60 * 60 * 1000) {
      rooms.delete(code)
    }
  }
}, 10 * 60 * 1000)

httpServer.listen(PORT, () => {
  console.log(`King's Cup server running on http://localhost:${PORT}`)
})

// Graceful shutdown: hosts (Render etc.) send SIGTERM on every deploy.
// Close sockets cleanly so clients reconnect to the new instance fast.
function shutdown(signal) {
  console.log(`${signal} received — shutting down`)
  for (const ws of wss.clients) {
    try { ws.close(1001, 'Server restarting') } catch {}
  }
  httpServer.close(() => process.exit(0))
  setTimeout(() => process.exit(0), 3000).unref()
}
process.on('SIGTERM', () => shutdown('SIGTERM'))
process.on('SIGINT', () => shutdown('SIGINT'))
