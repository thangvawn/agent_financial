import { useRef, useState } from 'react'
import { activateAiService, updatePersonalKey } from './researchApi'

export default function PersonalKeys({ providers, sessionId, onChange, onActive, onClose }) {
  const [selected, setSelected] = useState(providers[0]?.id ?? '')
  const [confirm, setConfirm] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const input = useRef(null)
  const provider = providers.find((item) => item.id === selected)
  async function change(remove) {
    if (!provider || busy) return
    const value = remove ? null : input.current.value.trim()
    input.current.value = ''
    setBusy(true)
    setMessage('')
    setError('')
    try {
      await updatePersonalKey(sessionId, provider.id, value)
      onChange(provider.id, !remove)
      setConfirm(false)
      setMessage(remove ? 'Đã xóa khóa ' + provider.label + '.' : 'Đã lưu khóa ' + provider.label + '.')
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }
  async function activate(id) {
    setBusy(true)
    setError('')
    setMessage('')
    try {
      await activateAiService(sessionId, id)
      onActive(id)
      setMessage(
        id === 'local' ? 'Đã chuyển sang gateway local.' : 'Đã kích hoạt ' + provider.label + '.',
      )
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <form
      className="rh-add"
      aria-label="Khóa API cá nhân"
      onSubmit={(e) => {
        e.preventDefault()
        change(false)
      }}
    >
      <h3>Khóa API cá nhân</h3>
      <p className="rh-hint">
        Research Hub, Trading Office và bước tạo giả thuyết AutoQuant đang dùng{' '}
        <strong>{providers.find((p) => p.active)?.label || 'Gateway local'}</strong>. Lưu khóa để dùng
        sau. Chỉ khi bấm kích hoạt, các yêu cầu mới được gửi tới dịch vụ cá nhân.
      </p>
      <label>
        Nhà cung cấp{' '}
        <select
          disabled={busy}
          value={selected}
          onChange={(e) => {
            setSelected(e.target.value)
            setConfirm(false)
            setMessage('')
            setError('')
            input.current.value = ''
          }}
        >
          {providers.map((p) => (
            <option key={p.id} value={p.id}>
              {p.label} · {p.active ? 'Đang kích hoạt' : p.configured ? 'Đã lưu khóa' : 'Chưa có khóa'}
            </option>
          ))}
        </select>
      </label>
      <label>
        {provider?.configured ? 'Khóa mới' : 'API key'}
        <input
          ref={input}
          type="password"
          autoComplete="off"
          spellCheck={false}
          required
          minLength={16}
          maxLength={1024}
          disabled={busy}
        />
      </label>
      <div className="rh-controls">
        <button type="submit" className="rh-primary" disabled={busy || !provider}>
          {provider?.configured ? 'Thay khóa' : 'Lưu khóa'}
        </button>
        {provider?.configured && !provider.active && (
          <button type="button" disabled={busy} onClick={() => activate(provider.id)}>
            Kích hoạt {provider.label}
          </button>
        )}
        {providers.some((p) => p.active) && (
          <button type="button" disabled={busy} onClick={() => activate('local')}>
            Dùng gateway local
          </button>
        )}
        {provider?.configured &&
          (confirm ? (
            <>
              <button type="button" disabled={busy} onClick={() => change(true)}>
                Xác nhận xóa khóa
              </button>
              <button type="button" disabled={busy} onClick={() => setConfirm(false)}>
                Giữ lại
              </button>
            </>
          ) : (
            <button type="button" disabled={busy} onClick={() => setConfirm(true)}>
              Xóa khóa
            </button>
          ))}
        <button type="button" disabled={busy} onClick={onClose}>
          Đóng
        </button>
      </div>
      {message && <p role="status">{message}</p>}
      {error && <p role="alert">{error}</p>}
    </form>
  )
}
