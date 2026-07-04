const VARIANTS = {
  pink: 'bg-neon-pink text-white glow-pink active:brightness-90',
  cyan: 'bg-neon-cyan text-night glow-cyan active:brightness-90',
  purple: 'bg-neon-purple text-white glow-purple active:brightness-90',
  gold: 'bg-neon-gold text-night glow-gold active:brightness-90',
  ghost: 'bg-panel-light text-white border border-white/15 active:bg-panel',
}

export default function BigButton({ children, variant = 'pink', className = '', disabled, ...props }) {
  return (
    <button
      className={`w-full rounded-2xl px-6 py-4 text-xl font-black tracking-wide transition
        active:scale-[0.97] disabled:opacity-40 disabled:shadow-none disabled:active:scale-100
        ${VARIANTS[variant]} ${className}`}
      disabled={disabled}
      {...props}
    >
      {children}
    </button>
  )
}
