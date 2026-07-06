import { useEffect, useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { apiBase, SERVER_URL } from '../lib/config.js'

// Cache the LAN IP lookup across mounts (one fetch per page load)
let lanIpPromise = null
function fetchLanIp() {
  if (!lanIpPromise) {
    lanIpPromise = fetch(`${apiBase()}/api/lan-url`)
      .then((r) => r.json())
      .then((d) => d.ip || null)
      .catch(() => null)
  }
  return lanIpPromise
}

const PRIVATE_HOST_RE = /^(localhost|127\.|192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/

export default function QRInvite({ code, compact }) {
  const [copied, setCopied] = useState(false)
  const [lanIp, setLanIp] = useState(null)

  useEffect(() => {
    let alive = true
    fetchLanIp().then((ip) => { if (alive) setLanIp(ip) })
    return () => { alive = false }
  }, [])

  // Phones can't open the host's "localhost" — swap in the LAN IP so the
  // QR code and invite link work for friends on the same Wi-Fi. When the
  // client is built against a remote server (Capacitor app), invites always
  // point at that server's public URL instead.
  const isLoopback = ['localhost', '127.0.0.1'].includes(location.hostname)
  const base = SERVER_URL
    ? SERVER_URL
    : isLoopback && lanIp
      ? `${location.protocol}//${lanIp}${location.port ? `:${location.port}` : ''}`
      : location.origin
  const url = `${base}/?join=${code}`
  const isLan = PRIVATE_HOST_RE.test(new URL(url).hostname)

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url)
    } catch {
      const ta = document.createElement('textarea')
      ta.value = url
      document.body.appendChild(ta)
      ta.select()
      document.execCommand('copy')
      ta.remove()
    }
    setCopied(true)
    setTimeout(() => setCopied(false), 1800)
  }

  async function share() {
    if (navigator.share) {
      try { await navigator.share({ title: "Join my King's Cup game!", url }) } catch {}
    } else {
      copyLink()
    }
  }

  return (
    <div className="flex flex-col items-center gap-3">
      <div className={`rounded-3xl bg-white p-4 ${compact ? '' : 'glow-cyan'}`}>
        <QRCodeSVG value={url} size={compact ? 132 : 180} level="M" />
      </div>
      <div className="text-center">
        <div className="text-xs font-bold uppercase tracking-[0.3em] text-white/50">Room code</div>
        <div className="text-5xl font-black tracking-[0.25em] text-neon-cyan text-glow-cyan select-all">
          {code}
        </div>
        <div className="mt-1 break-all text-xs font-semibold text-white/40 select-all">{url}</div>
        {isLan && (
          <div className="mt-1 text-xs font-bold text-neon-gold">
            📶 Friends must be on the same Wi-Fi
          </div>
        )}
      </div>
      <div className="flex w-full gap-2">
        <button
          onClick={copyLink}
          className="flex-1 rounded-xl bg-panel-light px-4 py-3 text-sm font-bold border border-white/15 active:scale-95 transition"
        >
          {copied ? '✅ Copied!' : '🔗 Copy Invite Link'}
        </button>
        <button
          onClick={share}
          className="rounded-xl bg-panel-light px-4 py-3 text-sm font-bold border border-white/15 active:scale-95 transition"
        >
          📤 Share
        </button>
      </div>
    </div>
  )
}
