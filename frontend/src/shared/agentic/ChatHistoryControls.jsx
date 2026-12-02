import { useRef, useState } from 'react'
import { Clock3, Plus } from 'lucide-react'
import './specialist-chat.css'

export default function ChatHistoryControls({ state, onSwitch }) {
  const { chat, items, busy, filter, error } = state
  const menu = useRef(null)
  const [confirm, setConfirm] = useState(false)
  async function choose(id) {
    if (await state.choose(id)) {
      onSwitch?.()
      menu.current.open = false
    }
  }
  return (
    <div className="sc-history">
      <div className="sc-history-bar">
        <details
          ref={menu}
          onToggle={(e) => {
            if (!e.currentTarget.open) setConfirm(false)
          }}
        >
          <summary aria-label="Lịch sử chat">
            <Clock3 size={15} /> Lịch sử
          </summary>
          <section className="sc-history-menu" aria-label="Các cuộc chat của trợ lý">
            <input
              type="search"
              maxLength={200}
              placeholder="Tìm trong lịch sử"
              aria-label="Tìm trong lịch sử"
              value={filter}
              onChange={(e) => state.search(e.target.value)}
            />
            <div className="sc-history-list">
              {items.map((item) => (
                <button
                  type="button"
                  key={item.id}
                  disabled={busy}
                  aria-pressed={item.id === chat?.id}
                  onClick={() => choose(item.id)}
                >
                  {item.title}
                </button>
              ))}
            </div>
            {!items.length && (
              <small>{filter ? 'Không tìm thấy cuộc chat phù hợp.' : 'Chưa có cuộc chat.'}</small>
            )}
            {state.hasMore && (
              <button type="button" onClick={state.more}>
                Xem thêm
              </button>
            )}
            {chat &&
              (confirm ? (
                <div className="sc-delete">
                  <p>Xóa cuộc chat “{chat.title}”?</p>
                  <button type="button" disabled={busy} onClick={() => setConfirm(false)}>
                    Hủy
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      if (await state.remove()) {
                        onSwitch?.()
                        setConfirm(false)
                        menu.current.open = false
                      }
                    }}
                  >
                    Xác nhận xóa
                  </button>
                </div>
              ) : (
                <button type="button" disabled={busy} onClick={() => setConfirm(true)}>
                  Xóa cuộc chat đang mở
                </button>
              ))}
          </section>
        </details>
        <span title={chat?.title}>{chat?.title || 'Cuộc chat mới'}</span>
        <button
          type="button"
          disabled={busy}
          aria-label="Tạo cuộc chat mới"
          title="Tạo cuộc chat mới"
          onClick={async () => {
            if (await state.newChat()) {
              onSwitch?.()
              menu.current.open = false
            }
          }}
        >
          <Plus size={16} />
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
    </div>
  )
}
