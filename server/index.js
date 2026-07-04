// Cup Chaos — room server. Express serves the built client; ws handles
// real-time room sync. Rooms live in memory (no accounts, no database).
import express from 'express'
import { createServer } from 'http'
import { WebSocketServer } from 'ws'
import path from 'path'
import fs from 'fs'
import os from 'os'
import { fileURLToPath } from 'url'
import { buildDeck, presetRules, avatarColor, PRESETS } from './gameData.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const PORT = process.env.PORT || 3004

const app = express()
const httpServer = createServer(app)
const wss = new WebSocketServer({ server: httpServer, path: '/ws' })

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

// Health check for Railway/Render deploy probes
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, rooms: rooms.size, uptime: Math.round(process.uptime()) })
})

// Serve the built client in production
const distDir = path.join(__dirname, '..', 'dist')
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir))
  app.get(/^(?!\/ws|\/api).*/, (_req, res) => res.sendFile(path.join(distDir, 'index.html')))
}

/** rooms: code -> room. room.sockets: playerId -> ws (not serialized) */
const rooms = new Map()

const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
function makeRoomCode() {
  for (let tries = 0; tries < 50; tries++) {
    let code = ''
    for (let i = 0; i < 4; i++) code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)]
    if (!rooms.has(code)) return code
  }
  // Practically unreachable; fall back to a longer code
  let code = ''
  for (let i = 0; i < 6; i++) code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)]
  return code
}

function makePlayer(id, name, isHost, index) {
  return {
    id,
    name: String(name || 'Player').slice(0, 20),
    avatarColor: avatarColor(index),
    isHost,
    isReady: isHost,
    connected: true,
    cardsDrawn: 0,
    penalties: 0,
  }
}

function makeRoom(code, mode) {
  const rulesPreset = mode === 'clean' ? 'clean' : 'classic'
  return {
    code,
    hostId: null,
    status: 'lobby', // lobby | active | ended
    mode, // classic | custom | clean
    presetKey: rulesPreset,
    players: [],
    deck: buildDeck(),
    discardPile: [],
    currentTurnIndex: 0,
    currentCard: null,
    rules: presetRules(rulesPreset),
    kingsDrawn: 0,
    rulesCreated: 0,
    finalKing: null,
    stats: null,
    createdAt: Date.now(),
    updatedAt: Date.now(),
    sockets: new Map(),
  }
}

function publicRoom(room) {
  const { sockets, deck, discardPile, ...rest } = room
  return {
    ...rest,
    deckCount: deck.length,
    discardCount: discardPile.length,
  }
}

function broadcast(room) {
  room.updatedAt = Date.now()
  const payload = publicRoom(room)
  for (const [pid, ws] of room.sockets) {
    if (ws.readyState === ws.OPEN) {
      ws.send(JSON.stringify({ type: 'state', room: payload, yourId: pid }))
    }
  }
}

function send(ws, msg) {
  if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(msg))
}

function sendError(ws, message) {
  send(ws, { type: 'error', message })
}

function attachToRoom(ws, room, playerId) {
  // Replace any stale socket for this player
  const old = room.sockets.get(playerId)
  if (old && old !== ws) { try { old.close() } catch {} }
  room.sockets.set(playerId, ws)
  ws.meta = { roomCode: room.code, playerId }
}

function computeStats(room) {
  const byCards = [...room.players].sort((a, b) => b.cardsDrawn - a.cardsDrawn)
  const byPenalties = [...room.players].sort((a, b) => b.penalties - a.penalties)
  return {
    mostCards: byCards[0] ? { name: byCards[0].name, count: byCards[0].cardsDrawn, avatarColor: byCards[0].avatarColor } : null,
    mostPenalties: byPenalties[0] && byPenalties[0].penalties > 0
      ? { name: byPenalties[0].name, count: byPenalties[0].penalties, avatarColor: byPenalties[0].avatarColor }
      : null,
    kingsDrawn: room.kingsDrawn,
    rulesCreated: room.rulesCreated,
    finalKing: room.finalKing,
    totalDrawn: room.discardPile.length + (room.currentCard ? 1 : 0),
  }
}

function endGame(room) {
  if (room.currentCard) {
    room.discardPile.push(room.currentCard)
    room.currentCard = null
  }
  room.stats = computeStats(room)
  room.status = 'ended'
}

function resetForNewGame(room) {
  room.deck = buildDeck()
  room.discardPile = []
  room.currentCard = null
  room.currentTurnIndex = 0
  room.kingsDrawn = 0
  room.rulesCreated = 0
  room.finalKing = null
  room.stats = null
  for (const p of room.players) {
    p.cardsDrawn = 0
    p.penalties = 0
    p.isReady = p.isHost
  }
}

const VALID_RANKS = new Set(['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'])

function sanitizeRules(input) {
  if (!input || typeof input !== 'object') return null
  const out = {}
  for (const rank of VALID_RANKS) {
    const r = input[rank]
    if (!r || typeof r !== 'object') return null
    out[rank] = {
      title: String(r.title || 'Rule').slice(0, 40),
      description: String(r.description || '').slice(0, 280),
      type: r.type === 'challenge' ? 'challenge' : 'drink',
    }
  }
  return out
}

const handlers = {
  create(ws, msg) {
    const playerId = String(msg.playerId || '')
    if (!playerId || !msg.name) return sendError(ws, 'Missing name.')
    const mode = ['classic', 'custom', 'clean'].includes(msg.mode) ? msg.mode : 'classic'
    const room = makeRoom(makeRoomCode(), mode)
    const host = makePlayer(playerId, msg.name, true, 0)
    room.hostId = playerId
    room.players.push(host)
    rooms.set(room.code, room)
    attachToRoom(ws, room, playerId)
    broadcast(room)
  },

  join(ws, msg) {
    const playerId = String(msg.playerId || '')
    const code = String(msg.code || '').toUpperCase().trim()
    const room = rooms.get(code)
    if (!room) return sendError(ws, `Room ${code || '?'} not found. Double-check the code!`)
    if (!playerId) return sendError(ws, 'Missing player id.')

    const existing = room.players.find((p) => p.id === playerId)
    if (existing) {
      // Rejoin / reconnect
      existing.connected = true
      if (msg.name) existing.name = String(msg.name).slice(0, 20)
      attachToRoom(ws, room, playerId)
      return broadcast(room)
    }
    if (room.status === 'ended') return sendError(ws, 'That game already ended. Ask the host for a new room!')
    if (!msg.name) return sendError(ws, 'Missing name.')
    if (room.players.length >= 16) return sendError(ws, 'Room is full (16 players max).')
    const player = makePlayer(playerId, msg.name, false, room.players.length)
    room.players.push(player)
    attachToRoom(ws, room, playerId)
    broadcast(room)
  },

  rejoin(ws, msg) {
    const room = rooms.get(String(msg.code || '').toUpperCase())
    const playerId = String(msg.playerId || '')
    const player = room?.players.find((p) => p.id === playerId)
    if (!room || !player) return send(ws, { type: 'rejoinFailed' })
    player.connected = true
    attachToRoom(ws, room, playerId)
    broadcast(room)
  },

  ready(ws, msg, room, player) {
    player.isReady = !!msg.isReady
    broadcast(room)
  },

  updateRules(ws, msg, room, player) {
    if (player.id !== room.hostId) return sendError(ws, 'Only the host can edit rules.')
    if (room.status !== 'lobby') return sendError(ws, 'Rules can only be edited before the game starts.')
    const rules = sanitizeRules(msg.rules)
    if (!rules) return sendError(ws, 'Invalid rules.')
    room.rules = rules
    room.presetKey = 'custom'
    room.mode = Object.values(rules).every((r) => r.type === 'challenge') ? 'clean' : 'custom'
    broadcast(room)
  },

  applyPreset(ws, msg, room, player) {
    if (player.id !== room.hostId) return sendError(ws, 'Only the host can change presets.')
    if (room.status !== 'lobby') return sendError(ws, 'Presets can only be changed before the game starts.')
    const key = PRESETS[msg.preset] ? msg.preset : 'classic'
    room.rules = presetRules(key)
    room.presetKey = key
    room.mode = key === 'classic' || key === 'wild' ? 'classic' : key === 'clean' ? 'clean' : 'custom'
    broadcast(room)
  },

  start(ws, msg, room, player) {
    if (player.id !== room.hostId) return sendError(ws, 'Only the host can start the game.')
    if (room.status !== 'lobby') return
    room.status = 'active'
    room.currentTurnIndex = 0
    broadcast(room)
  },

  draw(ws, msg, room, player) {
    if (room.status !== 'active') return
    const current = room.players[room.currentTurnIndex]
    if (!current) return
    // Strictly the current player — the host can't draw for others
    if (player.id !== current.id) {
      return sendError(ws, `Only ${current.name} can draw right now.`)
    }
    if (room.currentCard) return sendError(ws, 'Card already drawn — hit Next Player.')
    if (room.deck.length === 0) return endGame(room), broadcast(room)

    const card = room.deck.pop()
    card.isDrawn = true
    card.drawnBy = { id: current.id, name: current.name, avatarColor: current.avatarColor }
    current.cardsDrawn++

    if (card.rank === 'K') {
      room.kingsDrawn++
      card.kingNumber = room.kingsDrawn
      if (room.kingsDrawn === 4) {
        card.isFinalKing = true
        room.finalKing = { id: current.id, name: current.name, avatarColor: current.avatarColor }
      }
    }
    if (card.rank === 'J') room.rulesCreated++

    room.currentCard = card
    broadcast(room)
  },

  next(ws, msg, room, player) {
    if (room.status !== 'active') return
    const current = room.players[room.currentTurnIndex]
    // Strictly the current player, with one escape hatch: if they've
    // disconnected, the host may skip their turn so the game isn't stuck.
    const isCurrent = player.id === current?.id
    const hostSkipOffline = player.id === room.hostId && current?.connected === false
    if (!isCurrent && !hostSkipOffline) {
      return sendError(ws, `Only ${current?.name || 'the current player'} can tap Next.`)
    }
    if (!room.currentCard && !hostSkipOffline) return sendError(ws, 'Draw a card first!')
    if (room.currentCard) {
      room.discardPile.push(room.currentCard)
      room.currentCard = null
    }
    if (room.deck.length === 0) {
      endGame(room)
    } else {
      room.currentTurnIndex = (room.currentTurnIndex + 1) % room.players.length
    }
    broadcast(room)
  },

  addPenalty(ws, msg, room, player) {
    if (player.id !== room.hostId) return sendError(ws, 'Only the host can add penalty points.')
    const target = room.players.find((p) => p.id === msg.targetId)
    if (!target) return
    target.penalties = Math.max(0, target.penalties + (msg.delta === -1 ? -1 : 1))
    broadcast(room)
  },

  kick(ws, msg, room, player) {
    if (player.id !== room.hostId) return sendError(ws, 'Only the host can kick players.')
    const idx = room.players.findIndex((p) => p.id === msg.targetId)
    if (idx === -1 || room.players[idx].isHost) return
    const [kicked] = room.players.splice(idx, 1)
    const kickedWs = room.sockets.get(kicked.id)
    if (kickedWs) {
      send(kickedWs, { type: 'kicked' })
      room.sockets.delete(kicked.id)
      kickedWs.meta = null
    }
    if (room.players.length > 0) {
      if (room.currentTurnIndex > idx) room.currentTurnIndex--
      room.currentTurnIndex %= room.players.length
    } else {
      room.currentTurnIndex = 0
    }
    broadcast(room)
  },

  endGame(ws, msg, room, player) {
    if (player.id !== room.hostId) return sendError(ws, 'Only the host can end the game.')
    if (room.status !== 'active') return
    endGame(room)
    broadcast(room)
  },

  playAgain(ws, msg, room, player) {
    if (player.id !== room.hostId) return sendError(ws, 'Only the host can restart.')
    resetForNewGame(room)
    room.status = 'active'
    broadcast(room)
  },

  backToLobby(ws, msg, room, player) {
    if (player.id !== room.hostId) return sendError(ws, 'Only the host can reset the room.')
    resetForNewGame(room)
    room.status = 'lobby'
    broadcast(room)
  },

  leave(ws, msg, room, player) {
    room.sockets.delete(player.id)
    ws.meta = null
    if (player.isHost) {
      player.connected = false
    } else {
      const idx = room.players.findIndex((p) => p.id === player.id)
      if (idx !== -1) {
        room.players.splice(idx, 1)
        if (room.players.length > 0) {
          if (room.currentTurnIndex > idx) room.currentTurnIndex--
          room.currentTurnIndex %= room.players.length
        }
      }
    }
    broadcast(room)
  },
}

// Actions that don't require an existing room membership
const OPEN_ACTIONS = new Set(['create', 'join', 'rejoin'])

wss.on('connection', (ws) => {
  ws.isAlive = true
  ws.on('pong', () => { ws.isAlive = true })

  ws.on('message', (data) => {
    let msg
    try { msg = JSON.parse(data.toString()) } catch { return }
    const action = handlers[msg.action]
    if (!action) return

    if (OPEN_ACTIONS.has(msg.action)) return action(ws, msg)

    const room = ws.meta && rooms.get(ws.meta.roomCode)
    const player = room?.players.find((p) => p.id === ws.meta.playerId)
    if (!room || !player) return sendError(ws, 'You are not in a room.')
    action(ws, msg, room, player)
  })

  ws.on('close', () => {
    const room = ws.meta && rooms.get(ws.meta.roomCode)
    if (!room) return
    if (room.sockets.get(ws.meta.playerId) === ws) {
      room.sockets.delete(ws.meta.playerId)
      const player = room.players.find((p) => p.id === ws.meta.playerId)
      if (player) {
        player.connected = false
        broadcast(room)
      }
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
  console.log(`Cup Chaos server running on http://localhost:${PORT}`)
})

// Graceful shutdown: hosts (Railway/Render) send SIGTERM on every deploy.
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
