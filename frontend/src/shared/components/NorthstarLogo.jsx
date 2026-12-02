import { useId } from 'react'
import { motion } from 'framer-motion'

/**
 * Northstar Finance Brand Mark
 * Geometric 4-point Polaris star with an ascending amber trajectory beam.
 */
export default function NorthstarLogo({ size = 32, showText = true, className = '', animated = true }) {
  const beamId = useId()
  const iconMarkup = (
    <div
      className={`relative flex items-center justify-center flex-shrink-0 cursor-pointer ${className}`}
      style={{ width: size, height: size }}
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={beamId} x1="5" y1="35" x2="24" y2="16" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#E05A1B" stopOpacity="0.22" />
            <stop offset="58%" stopColor="#F59E42" stopOpacity="0.94" />
            <stop offset="100%" stopColor="#FFE6B3" />
          </linearGradient>
        </defs>
        <path
          className="northstar-logo__beam"
          d="M4.5 34.5 Q12 24 22.5 15.5 L24.5 17.5 Q15.5 28 4.5 34.5 Z"
          fill={`url(#${beamId})`}
        />
        <path
          className="northstar-logo__star"
          d="M23 4 C23.6 13.2 25.8 15.4 35 16 C25.8 16.6 23.6 18.8 23 28 C22.4 18.8 20.2 16.6 11 16 C20.2 15.4 22.4 13.2 23 4 Z"
          fill="var(--ink, #F8F5F0)"
        />
      </svg>
    </div>
  )

  if (!showText) {
    return animated ? (
      <motion.div whileHover={{ scale: 1.04 }} transition={{ duration: 0.15 }}>
        {iconMarkup}
      </motion.div>
    ) : (
      iconMarkup
    )
  }

  return (
    <motion.div
      className={`northstar-logo inline-flex items-center gap-2.5 select-none bg-transparent ${className}`}
      style={{ fontFamily: 'var(--font-sans)' }}
      whileHover={animated ? { scale: 1.03 } : undefined}
      transition={{ duration: 0.18, ease: 'easeOut' }}
    >
      {iconMarkup}
      <div className="northstar-logo__wordmark flex flex-col text-left" style={{ lineHeight: 1.12 }}>
        <span
          className="northstar-logo__name flex items-baseline gap-1 text-white"
          style={{ fontSize: '15px', fontWeight: 600, letterSpacing: '-0.025em' }}
        >
          Northstar <span style={{ fontWeight: 500, color: '#efb679' }}>Finance</span>
        </span>
        <span
          className="northstar-logo__subtitle uppercase text-zinc-400"
          style={{ fontSize: '9.5px', fontWeight: 500, letterSpacing: '0.14em', marginTop: '2px' }}
        >
          Intelligence Lab
        </span>
      </div>
    </motion.div>
  )
}
