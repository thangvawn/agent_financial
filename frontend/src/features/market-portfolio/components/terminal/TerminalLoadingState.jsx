import { DEFAULT_TABS } from '../../constants/terminalConfig'

export default function TerminalLoadingState() {
  return (
    <section className="global-terminal global-terminal--loading" aria-busy="true" aria-label="Đang tải Market & Portfolio">
      <div className="gt-loading__header">
        <div className="gt-skel gt-skel--title" />
        <div className="gt-skel gt-skel--search" />
        <div className="gt-skel gt-skel--status" />
      </div>
      <div className="gt-loading__tabs">
        {DEFAULT_TABS.map((tab) => <div className="gt-skel gt-skel--tab" key={tab.id} />)}
      </div>
      <div className="gt-loading__workspace">
        <div className="gt-skel gt-skel--panel" />
        <div className="gt-loading__main">
          <div className="gt-skel gt-skel--hero" />
          <div className="gt-skel gt-skel--chart" />
        </div>
        <div className="gt-skel gt-skel--panel" />
      </div>
      <span className="sr-only">Đang đồng bộ snapshot và dữ liệu biểu đồ.</span>
    </section>
  )
}

