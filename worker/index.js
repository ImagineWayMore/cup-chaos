// King's Cup — Cloudflare Worker entry.
// Routes: POST /api/rooms (create), /ws?room=CODE (WebSocket → Durable
// Object), /api/health; everything else falls through to static assets
// (the built Vite client in dist/, SPA fallback handled by wrangler).
import { randomCode } from '../server/roomLogic.js'
export { GameRoom } from './gameRoom.js'

export default {
  async fetch(request, env) {
    const url = new URL(request.url)

    if (url.pathname === '/api/health') {
      return Response.json({ ok: true, backend: 'cloudflare' })
    }

    // No LAN concept on Cloudflare — invite links use the public origin
    if (url.pathname === '/api/lan-url') {
      return Response.json({ ip: null })
    }

    if (url.pathname === '/api/rooms' && request.method === 'POST') {
      let body
      try { body = await request.json() } catch { body = {} }
      const { mode, playerId, name } = body || {}
      if (!playerId || !name) return Response.json({ error: 'Missing name.' }, { status: 400 })
      // Retry on the (rare) collision with a still-active room
      for (let attempt = 0; attempt < 8; attempt++) {
        const code = randomCode(attempt < 6 ? 4 : 6)
        const stub = env.ROOMS.get(env.ROOMS.idFromName(code))
        const res = await stub.fetch('https://room/init', {
          method: 'POST',
          body: JSON.stringify({ code, mode, playerId, name }),
        })
        if (res.ok) return Response.json({ code })
        if (res.status !== 409) return Response.json({ error: 'Could not create room.' }, { status: 500 })
      }
      return Response.json({ error: 'Could not create room.' }, { status: 500 })
    }

    if (url.pathname === '/ws') {
      if (request.headers.get('Upgrade') !== 'websocket') {
        return new Response('expected websocket', { status: 426 })
      }
      const code = String(url.searchParams.get('room') || '').toUpperCase().trim()
      if (!code) return new Response('missing room', { status: 400 })
      const stub = env.ROOMS.get(env.ROOMS.idFromName(code))
      return stub.fetch(request)
    }

    // Static assets (SPA fallback configured in wrangler.jsonc)
    return env.ASSETS.fetch(request)
  },
}
