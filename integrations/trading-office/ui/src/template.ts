import { icon } from './icons';

export const initialHtml = `
<a class="skip-link" href="#workspace">Đến không gian làm việc</a>
<div class="application" data-view="office" data-ui="v2">
  <aside class="sidebar" id="sidebar" aria-label="Phiên và đội ngũ">
    <div class="rail-heading">
      <strong>Phiên phân tích</strong>
      <button class="rail-run-entry" data-action="new" title="Chọn model cho phiên mới" aria-haspopup="dialog">${icon('plus')}<span class="run-entry-label">Chọn model</span></button>
      <button class="icon-button rail-close" data-action="toggle-sidebar" aria-label="Đóng thanh bên">${icon('close')}</button>
    </div>
    <button id="session-switch" class="rail-session" aria-expanded="false" aria-controls="session-picker">
      <span class="rail-session-symbol">${icon('layers')}</span>
      <span class="rail-context"><strong id="rail-ticker">Chọn phiên</strong><small id="rail-date"></small></span>
      ${icon('arrow','rail-chevron')}
    </button>
    <section class="rail-pane" id="team-pane" aria-labelledby="rail-team-title">
      <div class="rail-pane-head"><h2 id="rail-team-title">Đội phân tích</h2><span id="agent-count"></span></div>
      <label class="rail-search">${icon('search')}<input type="search" id="agent-search" aria-label="Tìm agent hoặc nhóm" placeholder="Tìm agent hoặc nhóm"></label>
      <div class="rail-scroll">
        <div id="roster"></div>
        <button id="system-agent" class="button secondary small-button" data-agent="system" hidden>Kiểm tra dữ liệu</button>
      </div>
    </section>
    <section class="rail-pane" id="session-picker" aria-labelledby="rail-sessions-title" hidden>
      <div class="rail-pane-head"><h2 id="rail-sessions-title">Chọn phiên</h2><span id="session-count"></span></div>
      <label class="rail-search">${icon('search')}<input type="search" id="session-search" aria-label="Tìm phiên theo mã hoặc ngày" placeholder="Tìm theo mã hoặc ngày"></label>
      <div id="session-list" class="rail-scroll"></div>
    </section>
    <div class="sidebar-footer">
      <span class="connection-dot"></span>
      <span id="connection-label">Đang kết nối…</span>
    </div>
  </aside>
  <button class="rail-backdrop" data-action="toggle-sidebar" aria-label="Đóng danh sách" tabindex="-1" hidden></button>

  <div class="main-shell">
    <header class="topbar">
      <div class="topbar-left">
        <button class="team-toggle" data-action="toggle-sidebar" aria-controls="sidebar" aria-label="Phiên và đội ngũ" title="Phiên và đội ngũ">${icon('team')}<span>Đội ngũ</span></button>
        <span id="research-session-label"></span>
      </div>
      <div class="topbar-right">
        <button class="icon-button inspector-toggle-btn" data-action="toggle-inspector" aria-label="Chi tiết agent" title="Chi tiết agent">${icon('target')}</button>
        <button class="button secondary small-button office-results-button" data-action="reports" aria-label="Đọc kết quả nghiên cứu" title="Đọc báo cáo" disabled>${icon('document')}<span>Báo cáo</span></button>
        <button class="button danger small-button" data-action="cancel" hidden>Dừng phiên</button>
        <button class="button primary small-button run-entry" data-action="new" title="Chọn model cho phiên mới" aria-haspopup="dialog">${icon('plus')}<span class="run-entry-prefix">Phiên mới · </span><span class="run-entry-label">Chọn model</span></button>
      </div>
    </header>
    <nav class="office-view-nav" aria-label="Màn hình phân tích">
      <button id="tab-office" data-view="office">Văn phòng 3D</button>
      <button id="tab-chat" data-view="chat">Chat</button>
      <button id="tab-workflow" data-view="workflow">Luồng phân tích</button>
      <button id="tab-research" data-view="research">Phiên đã lưu</button>
    </nav>
    <div id="notice" class="notice-bar" role="status" hidden></div>
    <main id="workspace" tabindex="-1">
      <section id="chat-view" aria-label="Chat phân tích" hidden></section>
      <div class="stage-container">
        <div class="stage-wrap">
          <div id="office-view" class="office-view" role="tabpanel" aria-label="Trading Office 3D">
            <div id="scene"></div>
            <div class="scene-controls">
              <button class="icon-button" data-action="zoom-in" aria-label="Phóng to" title="Phóng to">${icon('plus')}</button>
              <button class="icon-button" data-action="zoom-out" aria-label="Thu nhỏ" title="Thu nhỏ">${icon('minus')}</button>
              <span></span>
              <button class="icon-button" data-action="reset-view" aria-label="Đặt lại góc nhìn" title="Đặt lại góc nhìn">${icon('reset')}</button>
              <button class="icon-button" data-action="motion" id="motion-button" aria-label="Bật/tắt chuyển động" title="Chuyển động">${icon('pause')}</button>
              <button class="icon-button" data-action="focus" aria-label="Tập trung vào agent đã chọn" title="Tập trung agent">${icon('target')}</button>
            </div>
            <div class="stage-hint">Kéo để xoay · Chọn agent để xem báo cáo</div>
          </div>
          <div id="workflow-view" class="workflow-view" role="tabpanel" aria-label="Luồng phân tích" hidden></div>
          <div id="research-view" aria-labelledby="tab-research" hidden></div>
        </div>

        <aside class="inspector-drawer" id="inspector-drawer" aria-label="Chi tiết agent">
          <div class="inspector-header">
            <div class="inspector-title-wrap">
              <span>Chi tiết agent</span>
              <button class="icon-button" data-action="focus" aria-label="Tập trung">${icon('target')}</button>
            </div>
            <button class="icon-button" data-action="toggle-inspector" aria-label="Đóng panel">${icon('close')}</button>
          </div>
          <div id="agent-detail"></div>
          <div class="inspector-tabs" role="tablist">
            <button data-inspector="report" role="tab" aria-selected="true">Báo cáo</button>
            <button data-inspector="activity" role="tab" aria-selected="false">Hoạt động</button>
          </div>
          <div id="inspector-content" class="inspector-content" tabindex="0"></div>
          <div class="inspector-footer">
            <span id="report-caption">Đầu ra của phiên</span>
            <button class="inspector-read-button" data-action="read-agent-report" disabled>${icon('document')}Đọc rộng</button>
            <button class="icon-button" data-action="download" aria-label="Tải báo cáo">${icon('download')}</button>
          </div>
        </aside>
      </div>

      <div class="bottom-dock">
        <div id="replay-controls" class="replay-controls"></div>
        <div class="dock-actions">
          <span id="stage-status" class="stage-status"></span>
          <div id="office-footer" class="office-legend-dock"></div>
          <button class="dock-log-btn" aria-label="Dòng sự kiện" title="Dòng sự kiện" data-action="toggle-timeline">${icon('signal')}<span>Dòng sự kiện</span><span id="event-count" class="counter">0</span></button>
        </div>
      </div>

      <div class="timeline-tray" id="timeline-tray" hidden>
        <div class="timeline-tray-header">
          <div class="section-title">${icon('signal')}<span>Chi tiết dòng sự kiện</span></div>
          <label class="filter-label"><span class="sr-only">Lọc</span><select id="event-filter"><option value="all">Tất cả agent</option></select></label>
          <button class="icon-button" data-action="toggle-timeline">${icon('close')}</button>
        </div>
        <div id="timeline" class="timeline"></div>
      </div>
    </main>
  </div>

</div>

<dialog id="run-dialog" aria-labelledby="run-title">
  <form id="run-form">
    <div class="dialog-header">
      <div><div class="eyebrow">Phiên phân tích</div><h2 id="run-title">Tạo phiên phân tích</h2></div>
      <button type="button" class="icon-button" data-action="close-dialog" aria-label="Đóng">${icon('close')}</button>
    </div>
    <p class="dialog-description">Tạo phiên phân tích bằng cấu hình mô hình của bạn. Agent sẽ bắt đầu khi bạn chọn “Bắt đầu phân tích”.</p>
    <div id="run-fields"></div>
    <p id="form-error" class="form-error" role="alert" hidden></p>
    <div class="dialog-footer">
      <button type="button" class="button secondary" data-action="close-dialog">Để sau</button>
      <button type="submit" class="button primary" id="submit-run">${icon('play')}Bắt đầu phân tích</button>
    </div>
  </form>
</dialog>
<dialog id="delete-office-session" aria-labelledby="delete-office-title">
  <form method="dialog"><h2 id="delete-office-title">Xóa phiên phân tích?</h2>
    <p id="delete-office-description"></p>
    <div class="dialog-footer"><button class="button secondary" value="cancel" autofocus>Hủy</button>
      <button class="button secondary removal" value="delete">Xóa phiên</button></div>
  </form>
</dialog>
<div id="toast" class="toast" role="alert" hidden></div>
`;
