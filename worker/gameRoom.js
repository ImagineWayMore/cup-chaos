// King's Cup — Durable Object: one instance per room code.
// Holds the room state + WebSockets for that room. Uses the WebSocket
// Hibernation API so idle rooms cost nothing. Game rules come from the
// same roomLogic.js the Node server uses — identical behavior everywhere.
import * as logic from '../server/roomLogic.js'

const ROOM_TTL_MS = 6 * 60 * 60 * 1000 // reclaim codes for rooms idle > 6h

export class GameRoom {
  constructor(ctx, env) {
    this.ctx = ctx
    this.env = env
    this.room = null
    this.loaded = false
  }

  async load() {
    if (!this.loaded) {
      this.room = (await this.ctx.storage.get('room')) || null
      this.loaded = true
    }
  }

  save() {
    if (this.room) {
      this.room.updatedAt = Date.now()
      this.ctx.storage.put('room', this.room)
    }
  }

  async fetch(request) {
    const url = new URL(request.url)
    await this.load()

    // Room creation, called by the Worker's POST /api/rooms
    if (url.pathname === '/init' && request.method === 'POST') {
      const fresh = this.room && Date.now() - this.room.updatedAt < ROOM_TTL_MS && this.room.status !== 'ended'
      if (fresh) return new Response('code in use', { status: 409 })
      const { code, mode, playerId, name } = await request.json()
      if (!playerId || !name) return new Response('missing name', { status: 400 })
      await this.ctx.storage.deleteAll()
      this.room = logic.newRoom(code, mode)
      logic.addPlayer(this.room, { id: String(playerId), name }, true)
      logic.markConnected(this.room, String(playerId), false)
      this.save()
      this.ctx.storage.setAlarm(Date.now() + ROOM_TTL_MS)
      return Response.json({ code })
    }

    // WebSocket upgrade
    if (request.headers.get('Upgrade') === 'websocket') {
      const pair = new WebSocketPair()
      this.ctx.acceptWebSocket(pair[1])
      return new Response(null, { status: 101, webSocket: pair[0] })
    }

    return new Response('not found', { status: 404 })
  }

  sockets() {
    return this.ctx.getWebSockets()
  }

  socketsFor(playerId) {
    return this.sockets().filter((ws) => ws.deserializeAttachment()?.playerId === playerId)
  }

  send(ws, msg) {
    try { ws.send(JSON.stringify(msg)) } catch {}
  }

  broadcast() {
    const payload = logic.publicRoom(this.room)
    for (const ws of this.sockets()) {
      const pid = ws.deserializeAttachment()?.playerId
      if (pid) this.send(ws, { type: 'state', room: payload, yourId: pid })
    }
  }

  attach(ws, playerId) {
    for (const other of this.socketsFor(playerId)) {
      if (other !== ws) { try { other.close(1000, 'replaced') } catch {} }
    }
    ws.serializeAttachment({ playerId })
  }

  async webSocketMessage(ws, data) {
    await this.load()
    let msg
    try { msg = JSON.parse(typeof data === 'string' ? data : new TextDecoder().decode(data)) } catch { return }
    const playerId = String(msg.playerId || ws.deserializeAttachment()?.playerId || '')

    if (msg.action === 'join') {
      if (!this.room) return this.send(ws, { type: 'error', message: 'Room not found. Double-check the code!' })
      const r = logic.addPlayer(this.room, { id: playerId, name: msg.name })
      if (r.error) return this.send(ws, { type: 'error', message: r.error })
      this.attach(ws, playerId)
      this.save()
      return this.broadcast()
    }
    if (msg.action === 'rejoin') {
      if (!this.room || !logic.getPlayer(this.room, playerId)) return this.send(ws, { type: 'rejoinFailed' })
      logic.markConnected(this.room, playerId, true)
      this.attach(ws, playerId)
      this.save()
      return this.broadcast()
    }

    const attachedId = ws.deserializeAttachment()?.playerId
    const player = this.room && attachedId ? logic.getPlayer(this.room, attachedId) : null
    if (!this.room || !player) return this.send(ws, { type: 'error', message: 'You are not in a room.' })

    let result
    switch (msg.action) {
      case 'ready': result = logic.setReady(this.room, player.id, msg.isReady); break
      case 'updateRules': result = logic.setRules(this.room, player.id, msg.rules); break
      case 'applyPreset': result = logic.applyPresetTo(this.room, player.id, msg.preset); break
      case 'start': result = logic.startGame(this.room, player.id); break
      case 'draw': result = logic.drawCard(this.room, player.id); break
      case 'next': result = logic.nextTurn(this.room, player.id); break
      case 'addPenalty': result = logic.addPenalty(this.room, player.id, msg.targetId, msg.delta); break
      case 'endGame': result = logic.endGameNow(this.room, player.id); break
      case 'playAgain': result = logic.playAgain(this.room, player.id); break
      case 'backToLobby': result = logic.backToLobby(this.room, player.id); break
      case 'kick': {
        result = logic.kickPlayer(this.room, player.id, msg.targetId)
        if (result.kicked) {
          for (const kws of this.socketsFor(result.kicked.id)) {
            this.send(kws, { type: 'kicked' })
            kws.serializeAttachment({})
            try { kws.close(1000, 'kicked') } catch {}
          }
        }
        break
      }
      case 'leave': {
        result = logic.removePlayer(this.room, player.id)
        ws.serializeAttachment({})
        break
      }
      default: return
    }
    if (result?.error) return this.send(ws, { type: 'error', message: result.error })
    this.save()
    this.broadcast()
  }

  async webSocketClose(ws) {
    await this.load()
    const pid = ws.deserializeAttachment()?.playerId
    if (!this.room || !pid) return
    // Only mark offline if this was their last open socket
    const remaining = this.socketsFor(pid).filter((s) => s !== ws)
    if (remaining.length === 0) {
      logic.markConnected(this.room, pid, false)
      this.save()
      this.broadcast()
    }
    if (this.sockets().length === 0) {
      this.ctx.storage.setAlarm(Date.now() + ROOM_TTL_MS)
    }
  }

  async webSocketError(ws) {
    return this.webSocketClose(ws)
  }

  // Reclaim storage for abandoned rooms
  async alarm() {
    await this.load()
    if (this.sockets().length === 0 && this.room && Date.now() - this.room.updatedAt >= ROOM_TTL_MS) {
      await this.ctx.storage.deleteAll()
      this.room = null
    } else if (this.room) {
      this.ctx.storage.setAlarm(Date.now() + ROOM_TTL_MS)
    }
  }
}
