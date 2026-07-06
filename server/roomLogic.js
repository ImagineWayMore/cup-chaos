// Pure game logic shared by BOTH backends (Node server and the Cloudflare
// Durable Object). No sockets, no I/O — functions mutate a plain room object
// and return { ok } or { error }. Transports handle connections/broadcasts.
import { buildDeck, presetRules, avatarColor, PRESETS } from './gameData.js'

export const VALID_MODES = ['classic', 'custom', 'clean']

export function newRoom(code, mode) {
  const key = mode === 'clean' ? 'clean' : 'classic'
  return {
    code,
    hostId: null,
    status: 'lobby', // lobby | active | ended
    mode: VALID_MODES.includes(mode) ? mode : 'classic',
    presetKey: key,
    players: [],
    deck: buildDeck(),
    discardPile: [],
    currentTurnIndex: 0,
    currentCard: null,
    rules: presetRules(key),
    kingsDrawn: 0,
    rulesCreated: 0,
    finalKing: null,
    stats: null,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  }
}

export function publicRoom(room) {
  const { deck, discardPile, sockets, ...rest } = room
  return { ...rest, deckCount: deck.length, discardCount: discardPile.length }
}

export function addPlayer(room, { id, name }, isHost = false) {
  const existing = room.players.find((p) => p.id === id)
  if (existing) {
    existing.connected = true
    if (name) existing.name = String(name).slice(0, 20)
    return { ok: true, player: existing, rejoined: true }
  }
  if (room.status === 'ended') return { error: 'That game already ended. Ask the host for a new room!' }
  if (!name) return { error: 'Missing name.' }
  if (room.players.length >= 16) return { error: 'Room is full (16 players max).' }
  const player = {
    id,
    name: String(name).slice(0, 20),
    avatarColor: avatarColor(room.players.length),
    isHost,
    isReady: isHost,
    connected: true,
    cardsDrawn: 0,
    penalties: 0,
  }
  if (isHost) room.hostId = id
  room.players.push(player)
  return { ok: true, player }
}

export function getPlayer(room, playerId) {
  return room.players.find((p) => p.id === playerId) || null
}

export function markConnected(room, playerId, connected) {
  const p = getPlayer(room, playerId)
  if (p) p.connected = connected
  return { ok: true }
}

export function setReady(room, playerId, isReady) {
  const p = getPlayer(room, playerId)
  if (p) p.isReady = !!isReady
  return { ok: true }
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

export function setRules(room, actorId, rulesInput) {
  if (actorId !== room.hostId) return { error: 'Only the host can edit rules.' }
  if (room.status !== 'lobby') return { error: 'Rules can only be edited before the game starts.' }
  const rules = sanitizeRules(rulesInput)
  if (!rules) return { error: 'Invalid rules.' }
  room.rules = rules
  room.presetKey = 'custom'
  room.mode = Object.values(rules).every((r) => r.type === 'challenge') ? 'clean' : 'custom'
  return { ok: true }
}

export function applyPresetTo(room, actorId, presetKey) {
  if (actorId !== room.hostId) return { error: 'Only the host can change presets.' }
  if (room.status !== 'lobby') return { error: 'Presets can only be changed before the game starts.' }
  const key = PRESETS[presetKey] ? presetKey : 'classic'
  room.rules = presetRules(key)
  room.presetKey = key
  room.mode = key === 'classic' || key === 'wild' ? 'classic' : key === 'clean' ? 'clean' : 'custom'
  return { ok: true }
}

export function startGame(room, actorId) {
  if (actorId !== room.hostId) return { error: 'Only the host can start the game.' }
  if (room.status !== 'lobby') return { ok: true }
  room.status = 'active'
  room.currentTurnIndex = 0
  return { ok: true }
}

export function drawCard(room, actorId) {
  if (room.status !== 'active') return { ok: true }
  const current = room.players[room.currentTurnIndex]
  if (!current) return { ok: true }
  // Strictly the current player — the host can't draw for others
  if (actorId !== current.id) return { error: `Only ${current.name} can draw right now.` }
  if (room.currentCard) return { error: 'Card already drawn — hit Next Player.' }
  if (room.deck.length === 0) return endGameNow(room)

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
  return { ok: true }
}

export function nextTurn(room, actorId) {
  if (room.status !== 'active') return { ok: true }
  const current = room.players[room.currentTurnIndex]
  // Strictly the current player, with one escape hatch: if they've
  // disconnected, the host may skip their turn so the game isn't stuck.
  const isCurrent = actorId === current?.id
  const hostSkipOffline = actorId === room.hostId && current?.connected === false
  if (!isCurrent && !hostSkipOffline) {
    return { error: `Only ${current?.name || 'the current player'} can tap Next.` }
  }
  if (!room.currentCard && !hostSkipOffline) return { error: 'Draw a card first!' }
  if (room.currentCard) {
    room.discardPile.push(room.currentCard)
    room.currentCard = null
  }
  if (room.deck.length === 0) {
    endGameNow(room)
  } else {
    room.currentTurnIndex = (room.currentTurnIndex + 1) % room.players.length
  }
  return { ok: true }
}

export function addPenalty(room, actorId, targetId, delta) {
  if (actorId !== room.hostId) return { error: 'Only the host can add penalty points.' }
  const target = getPlayer(room, targetId)
  if (target) target.penalties = Math.max(0, target.penalties + (delta === -1 ? -1 : 1))
  return { ok: true }
}

export function kickPlayer(room, actorId, targetId) {
  if (actorId !== room.hostId) return { error: 'Only the host can kick players.' }
  const idx = room.players.findIndex((p) => p.id === targetId)
  if (idx === -1 || room.players[idx].isHost) return { ok: true, kicked: null }
  const [kicked] = room.players.splice(idx, 1)
  if (room.players.length > 0) {
    if (room.currentTurnIndex > idx) room.currentTurnIndex--
    room.currentTurnIndex %= room.players.length
  } else {
    room.currentTurnIndex = 0
  }
  return { ok: true, kicked }
}

export function removePlayer(room, playerId) {
  const player = getPlayer(room, playerId)
  if (!player) return { ok: true }
  if (player.isHost) {
    player.connected = false
    return { ok: true }
  }
  const idx = room.players.findIndex((p) => p.id === playerId)
  room.players.splice(idx, 1)
  if (room.players.length > 0) {
    if (room.currentTurnIndex > idx) room.currentTurnIndex--
    room.currentTurnIndex %= room.players.length
  }
  return { ok: true }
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

export function endGameNow(room, actorId) {
  if (actorId !== undefined && actorId !== room.hostId) return { error: 'Only the host can end the game.' }
  if (actorId !== undefined && room.status !== 'active') return { ok: true }
  if (room.currentCard) {
    room.discardPile.push(room.currentCard)
    room.currentCard = null
  }
  room.stats = computeStats(room)
  room.status = 'ended'
  return { ok: true }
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

export function playAgain(room, actorId) {
  if (actorId !== room.hostId) return { error: 'Only the host can restart.' }
  resetForNewGame(room)
  room.status = 'active'
  return { ok: true }
}

export function backToLobby(room, actorId) {
  if (actorId !== room.hostId) return { error: 'Only the host can reset the room.' }
  resetForNewGame(room)
  room.status = 'lobby'
  return { ok: true }
}

const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
export function randomCode(len = 4) {
  let code = ''
  for (let i = 0; i < len; i++) code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)]
  return code
}
