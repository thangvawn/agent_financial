import { PERIOD_RANGES } from '../../content/simulationTickers'

export default function SimLabRangeFooter({ period, onPeriod, children }) {
  return (
    <footer className="pt-range">
      <nav aria-label="Khoảng dữ liệu">
        {PERIOD_RANGES.map(([key, label]) => (
          <button
            key={key}
            type="button"
            aria-pressed={period === key}
            onClick={() => onPeriod(key)}
          >
            {label}
          </button>
        ))}
      </nav>
      {children}
    </footer>
  )
}
