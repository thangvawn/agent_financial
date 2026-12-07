import { Building2, Layers3, ShieldCheck, Wallet } from 'lucide-react'
import { groupForMode, SIMULATION_GROUPS, simulationModeHref } from '../../content/simulationNavigation'

const icons = { analysis: Building2, strategy: Layers3, paper: Wallet }

export default function SimLabModeSwitch({ mode, onMode, children }) {
  const active = groupForMode(mode)
  function follow(event, id) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    if (id !== mode) onMode(id)
  }

  return (
    <div className="sim-nav">
      <nav className="sim-nav-groups" aria-label="Nhóm chức năng Simulation Lab">
        {SIMULATION_GROUPS.map((group) => {
          const current = active.id === group.id
          const target = current ? mode : group.tools[0].id
          const Icon = icons[group.id]
          return (
            <a
              key={group.id}
              href={simulationModeHref(target)}
              onClick={(e) => follow(e, target)}
              aria-current={current ? 'true' : undefined}
              title={group.tools.map((t) => t.label).join(' · ')}
            >
              <Icon size={16} aria-hidden="true" />
              {group.label}
            </a>
          )
        })}
      </nav>
      <div className="sim-nav-context">
        {active.tools.length > 1 ? (
          <nav className="sim-nav-tools" aria-label={'Công cụ ' + active.label}>
            {active.tools.map((tool) => (
              <a
                key={tool.id}
                href={simulationModeHref(tool.id)}
                onClick={(e) => follow(e, tool.id)}
                title={tool.description}
                aria-current={mode === tool.id ? 'page' : undefined}
              >
                {tool.label}
              </a>
            ))}
          </nav>
        ) : (
          <strong className="sim-nav-current" aria-current="page">{active.tools[0].label}</strong>
        )}
        <span className="sim-nav-trust" title="Chuẩn khớp lệnh HOSE/HNX · Lô 100 cp · Chu kỳ T+2.5">
          <ShieldCheck size={13} aria-hidden="true" />
          VN Market · T+2.5 · Phí 0,15%
        </span>
        {children}
      </div>
    </div>
  )
}
