// Server origin configuration.
//
// By default the client talks to the origin it was served from (web app,
// PWA, LAN party — all same-origin). Set VITE_SERVER_URL at build time when
// the client is packaged separately from the game server — e.g. the future
// Capacitor iOS/Android app, which loads from capacitor://localhost and
// must reach the real server:
//
//   VITE_SERVER_URL=https://cupchaos.example.com npm run build

export const SERVER_URL = (import.meta.env.VITE_SERVER_URL || '').replace(/\/+$/, '')

/** Base for HTTP API calls ('' = relative, same-origin). */
export function apiBase() {
  return SERVER_URL
}

/** Full WebSocket endpoint URL for a specific room. */
export function wsEndpoint(roomCode) {
  const base = SERVER_URL
    ? SERVER_URL.replace(/^http/, 'ws')
    : `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}`
  return `${base}/ws?room=${encodeURIComponent(roomCode)}`
}

/** Origin that invite links / QR codes should point at. */
export function inviteOrigin() {
  return SERVER_URL || location.origin
}
