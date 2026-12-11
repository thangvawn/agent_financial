import { useEffect, useRef, useState } from 'react'
import { ArrowUpRight, BookOpen, KeyRound, LibraryBig, Plus, Search, Trash2 } from 'lucide-react'
import {
  addPaper,
  catalogSelection,
  isActive,
  languages,
  listPapers,
  personalKeys,
  paperAction,
  statusLabel,
} from './researchApi'
import PersonalKeys from './PersonalKeys'
import PaperReader from './PaperReader'
import './research.css'

function AddPaper({ sessionId, providers, catalogPaper, papers, onKeys, onAdded, onClose }) {
  const active = providers.find((p) => p.active)
  const provider = active?.id || 'local'
  const [method, setMethod] = useState(catalogPaper?.translation_source ? 'link' : 'file')
  const [file, setFile] = useState(null)
  const [source, setSource] = useState('')
  const [language, setLanguage] = useState('vi')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const existing = method === 'link' && catalogPaper && papers?.find(paper =>
    paper.metadata?.catalog?.id === catalogPaper.id && paper.source === catalogPaper.job_source &&
    paper.language === language && paper.billing_provider === provider)
  async function submit(event) {
    event.preventDefault()
    if (existing) {
      onAdded(existing)
      return
    }
    setBusy(true)
    setError('')
    try {
      onAdded(
        await addPaper(sessionId, {
          file: method === 'file' ? file : null,
          source: source.trim(),
          catalogId: catalogPaper?.id,
          language,
          provider,
        }),
      )
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <form className="rh-add" onSubmit={submit}>
      <h3>{catalogPaper ? catalogPaper.title : 'Thêm tài liệu nghiên cứu'}</h3>
      {catalogPaper && <div>
        {catalogPaper.authors.length > 0 && <p>{catalogPaper.authors.join(', ')}</p>}
        <a href={'?tab=docs&type=paper&paper=' + encodeURIComponent(catalogPaper.id)}>Về bài trong danh mục</a>{' · '}
        {catalogPaper.url && <a href={catalogPaper.url} target="_blank" rel="noreferrer">Xem trang công bố</a>}
        {!catalogPaper.translation_source && <p>Nguồn này cần tệp PDF. Hãy chọn bản bạn được phép sử dụng để dịch trong thư viện cá nhân.</p>}
      </div>}
      <div className="rh-controls">
        <span>Dịch vụ dịch · {active?.label || 'Gateway local'}</span>
        <button type="button" onClick={onKeys}>
          Đổi dịch vụ AI
        </button>
      </div>
      <label>
        Nguồn tài liệu{' '}
        <select value={method} onChange={(e) => setMethod(e.target.value)}>
          <option value="file">Tệp PDF</option>
          {(!catalogPaper || catalogPaper.translation_source) && <option value="link">{catalogPaper ? 'Toàn văn từ danh mục' : 'Liên kết hoặc mã bài được hỗ trợ'}</option>}
        </select>
      </label>
      {method === 'file' ? (
        <label>
          Chọn PDF có lớp văn bản · tối đa 16 MB
          <input
            type="file"
            required
            accept="application/pdf,.pdf"
            onChange={(e) => setFile(e.target.files[0])}
          />
        </label>
      ) : catalogPaper ? (
        <p className="rh-hint">Nguồn dịch · {catalogPaper.translation_source}</p>
      ) : (
        <label>
          arXiv ID, DOI arXiv/JOSS hoặc liên kết bài FEDS/IFDP
          <input
            required
            maxLength={600}
            value={source}
            onChange={(e) => setSource(e.target.value)}
            placeholder="Ví dụ: 10.21105/joss.00024"
          />
        </label>
      )}
      <label>
        Ngôn ngữ đích{' '}
        <select value={language} onChange={(e) => setLanguage(e.target.value)}>
          {Object.entries(languages).map(([id, label]) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <p className="rh-hint">
        {active
          ? 'Bản dịch dùng khóa cá nhân của bạn tại ' + active.label + '.'
          : 'Bản dịch dùng gateway local của Northstar.'}
      </p>
      {error && <p role="alert">{error}</p>}
      <div className="rh-controls">
        <button className="rh-primary" disabled={busy || !providers.length} type="submit">
          {busy ? 'Đang gửi…' : existing ? (existing.status === 'completed' ? 'Mở bản dịch đã có' : 'Xem tác vụ đã có') : catalogPaper ? 'Bắt đầu dịch' : 'Thêm và dịch'}
        </button>
        <button disabled={busy} type="button" onClick={onClose}>
          Đóng
        </button>
      </div>
    </form>
  )
}

export default function ResearchHub({ sessionId, catalogId, onCloseCatalog }) {
  const [selection, setSelection] = useState(null)
  const [selectionError, setSelectionError] = useState('')
  const [selectionRevision, retrySelection] = useState(0)
  useEffect(() => {
    if (!catalogId) return
    const controller = new AbortController()
    catalogSelection(sessionId, catalogId, controller.signal).then(value => {
      if (!controller.signal.aborted) {
        setSelection(value)
        setSelectionError('')
      }
    }).catch(err => {
      if (!controller.signal.aborted) setSelectionError(err.message)
    })
    return () => controller.abort()
  }, [catalogId, sessionId, selectionRevision])
  const selected = catalogId && selection?.id === catalogId ? selection : null
  const [items, setItems] = useState(null)
  const [adding, setAdding] = useState(false)
  const [managingKeys, setManagingKeys] = useState(
    () => new URLSearchParams(window.location.search).get('settings') === 'ai-keys',
  )
  const [providers, setProviders] = useState([])
  const [keysError, setKeysError] = useState('')
  const [keysRevision, reloadKeys] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    personalKeys(sessionId, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) {
          setProviders(data)
          setKeysError('')
        }
      })
      .catch((err) => {
        if (!controller.signal.aborted) setKeysError(err.message)
      })
    return () => controller.abort()
  }, [sessionId, keysRevision])
  const [reader, setReader] = useState(null)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')
  const [error, setError] = useState('')
  const [revision, refresh] = useState(0)
  const [busy, setBusy] = useState(false)
  const [confirm, setConfirm] = useState(null)
  const [submittedId, setSubmittedId] = useState(null)
  function closeAdd() {
    setAdding(false)
    if (catalogId) onCloseCatalog?.()
    setSelection(null)
    setSelectionError('')
  }
  const generation = useRef(0)
  useEffect(() => {
    const controller = new AbortController()
    let timer
    async function load() {
      const current = generation.current
      try {
        const rows = await listPapers(sessionId, controller.signal)
        if (!controller.signal.aborted && current === generation.current) {
          setItems(rows)
          setError('')
        }
        if (rows.some((p) => isActive(p.status)) && !controller.signal.aborted)
          timer = setTimeout(load, 1800)
      } catch (err) {
        if (!controller.signal.aborted) setError(err.message)
      }
    }
    load()
    return () => {
      controller.abort()
      clearTimeout(timer)
    }
  }, [revision, sessionId])
  function reload() {
    generation.current += 1
    refresh((n) => n + 1)
  }
  async function change(paper, operation) {
    setBusy(true)
    try {
      await paperAction(sessionId, paper.id, operation)
      setConfirm(null)
      reload()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }
  function closeReader() {
    setReader(null)
    // A catalog form disappears after opening an existing translation.
    // Its library entry is the return target when the opener no longer exists.
    requestAnimationFrame(() => {
      if (document.activeElement === document.body) {
        document.getElementById('paper-' + reader)?.querySelector('.rh-read')?.focus()
      }
    })
  }
  const submitted = items?.find(p => p.id === submittedId)
  const opened = items?.find((p) => p.id === reader)
  const filtered = (items || []).filter(
    (p) =>
      (filter === 'all' || (filter === 'active' ? isActive(p.status) : p.status === filter)) &&
      [p.title, p.metadata.doi, p.metadata.arxiv, ...(p.metadata.authors || [])]
        .join(' ')
        .toLocaleLowerCase()
        .includes(search.trim().toLocaleLowerCase()),
  )
  return (
    <section className="rh" aria-label="Research Hub">
      <div className="rh-library">
        <header className="rh-header">
          <div>
            <h2>Research Hub</h2>
            <p>Thư viện bài nghiên cứu cá nhân</p>
          </div>
          <div className="rh-controls">
            <button
              type="button"
              aria-expanded={managingKeys}
              onClick={() => setManagingKeys(!managingKeys)}
            >
              <KeyRound size={16} /> Khóa API cá nhân
            </button>
            <button className="rh-primary" type="button" onClick={() => { closeAdd(); setAdding(true) }}>
              <Plus size={16} /> Thêm paper
            </button>
          </div>
        </header>
        {keysError && (
          <p role="alert">
            {keysError}{' '}
            <button type="button" onClick={() => reloadKeys((n) => n + 1)}>
              Tải lại dịch vụ
            </button>
          </p>
        )}
        {managingKeys && providers.length > 0 && (
          <PersonalKeys
            sessionId={sessionId}
            providers={providers}
            onClose={() => setManagingKeys(false)}
            onActive={(id) => setProviders((old) => old.map((p) => ({ ...p, active: p.id === id })))}
            onChange={(id, configured) => {
              setProviders((old) =>
                old.map((p) => (p.id === id ? { ...p, configured, active: configured && p.active } : p)),
              )
            }}
          />
        )}
        {catalogId && !selected && (selectionError ? <div role="alert">{selectionError}{' '}
          <button type="button" onClick={() => retrySelection(n => n + 1)}>Thử lại</button>{' '}
          <button type="button" onClick={closeAdd}>Đóng</button>
        </div> : <p role="status">Đang mở bài nghiên cứu đã chọn…</p>)}
        {(adding || selected) && (
          <AddPaper
            key={selected?.id || 'manual'}
            catalogPaper={selected}
            papers={items}
            providers={providers}
            onKeys={() => setManagingKeys(true)}
            sessionId={sessionId}
            onClose={closeAdd}
            onAdded={(p) => {
              closeAdd()
              setSubmittedId(p.id)
              if (selected && p.status === 'completed') setReader(p.id)
              setItems((old) => [p, ...(old || []).filter((row) => row.id !== p.id)])
              setSearch('')
              setFilter('all')
              reload()
            }}
          />
        )}
        {error && (
          <div role="alert">
            {error}{' '}
            <button type="button" onClick={reload}>
              Tải lại
            </button>
          </div>
        )}
        {items === null ? (
          <p role="status">Đang tải thư viện…</p>
        ) : (
          <>
            {!!items.length && (
              <div className="rh-library-controls">
                <span className="rh-result-count" role="status">
                  {filtered.length}{(search.trim() || filter !== 'all') && ' / ' + items.length} tài liệu
                </span>
                <label className="rh-search">
                  <Search aria-hidden="true" size={17} />
                  <input
                    type="search"
                    aria-label="Tìm paper"
                    placeholder="Tìm tiêu đề, tác giả, DOI…"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </label>
                <select
                  aria-label="Lọc trạng thái"
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                >
                  {Object.entries({
                    all: 'Mọi trạng thái',
                    active: 'Đang xử lý',
                    completed: 'Đã dịch',
                    failed: 'Thất bại',
                    cancelled: 'Đã hủy',
                  }).map(([v, l]) => (
                    <option key={v} value={v}>
                      {l}
                    </option>
                  ))}
                </select>
              </div>
            )}
            {filtered.length === 0 && (
              <div className="rh-empty">
                <LibraryBig size={28} />
                <h3>
                  {items.length ? 'Không có tài liệu khớp bộ lọc' : 'Thư viện chưa có bài nghiên cứu'}
                </h3>
                {!items.length && (
                  <p>Thêm PDF hoặc nhập nguồn bài báo để đọc bản gốc và bản dịch cùng nhau.</p>
                )}
              </div>
            )}
            {submitted && <p role="status">
              <a href={'#paper-' + submitted.id}>{submitted.title}</a> · {statusLabel[submitted.status]}
            </p>}
            <ul className="rh-list">
              {filtered.map((p) => (
                <li key={p.id} id={'paper-' + p.id}>
                  <div className="rh-record">
                    <div className="rh-record-labels">
                      <span className={'rh-status rh-status--' + p.status}>{statusLabel[p.status]}</span>
                      <span>{languages[p.language]}</span>
                    </div>
                    <h3>{p.title}</h3>
                    {p.metadata.authors?.length > 0 && <p className="rh-authors">{p.metadata.authors.join(', ')}</p>}
                    <p className="rh-hint">
                      {[
                        p.metadata.year,
                        p.source === 'upload' ? 'PDF tải lên' : p.source.startsWith('fed:') ? 'Federal Reserve' : p.source,
                        p.billing_provider === 'local' ? 'Gateway local' : providers.find(item => item.id === p.billing_provider)?.label,
                        'Thêm ngày ' + new Date(p.created * 1000).toLocaleDateString('vi-VN'),
                      ].filter(Boolean).join(' · ')}
                    </p>
                    {(p.metadata.catalog?.id || p.metadata.url) && <div className="rh-source-links">
                      {p.metadata.catalog?.id && (
                        <a href={'?tab=docs&type=paper&paper=' + encodeURIComponent(p.metadata.catalog.id)}>
                          Xem bài trong kho nghiên cứu
                        </a>
                      )}
                      {p.metadata.url && (
                        <a href={p.metadata.url} target="_blank" rel="noreferrer">
                          Mở tại nguồn <ArrowUpRight aria-hidden="true" size={14} />
                        </a>
                      )}
                    </div>}
                  </div>
                  <div className="rh-record-details">
                    {p.metadata.abstract && (
                      <details>
                        <summary>Tóm tắt gốc</summary>
                        <p>{p.metadata.abstract}</p>
                      </details>
                    )}
                    {isActive(p.status) && p.total > 0 && (
                      <div role="status">
                        <progress value={p.done} max={p.total} /> {p.done}/{p.total} đoạn đã dịch
                      </div>
                    )}
                    {p.error && <p className="rh-error">{p.error}</p>}
                    {p.review.checked && (
                      <details>
                        <summary>
                          Kiểm tra bản dịch
                          {p.warnings.length > 0 && ' · ' + p.warnings.length + ' cảnh báo'}
                        </summary>
                        <p>
                          Rosettex {p.review.version} đã kiểm tra {p.review.segments} đoạn. Số vòng sửa:{' '}
                          {p.review.repairs}.
                        </p>
                        <p>
                          {p.input_tokens} token đầu vào · {p.output_tokens} token đầu ra
                          {p.cost_usd != null && ' · ' + p.cost_usd.toFixed(5) + ' USD'}
                          {p.review.reused && ' · Dùng lại bản đã kiểm tra'}
                        </p>
                        {p.warnings.map((w, i) => (
                          <p key={i}>{w}</p>
                        ))}
                      </details>
                    )}
                  </div>
                  <div className="rh-record-actions">
                    {p.pages > 0 && (
                      <button className="rh-read" type="button" onClick={() => setReader(p.id)}>
                        <BookOpen aria-hidden="true" size={17} />
                        {p.status === 'completed' ? 'Đọc bản dịch' : 'Đọc bản gốc'}
                      </button>
                    )}
                    {isActive(p.status) && (
                      <button disabled={busy} type="button" onClick={() => change(p, 'cancel')}>
                        Hủy tác vụ
                      </button>
                    )}
                    {['failed', 'cancelled'].includes(p.status) && (
                      <button disabled={busy} type="button" onClick={() => change(p, 'retry')}>
                        Thử lại · {providers.find((p) => p.active)?.label || 'Gateway local'}
                      </button>
                    )}
                    {confirm === p.id ? (
                      <>
                        <button disabled={busy} type="button" onClick={() => change(p, 'delete')}>
                          Xác nhận xóa tài liệu
                        </button>
                        <button type="button" onClick={() => setConfirm(null)}>
                          Giữ lại
                        </button>
                      </>
                    ) : (
                      <button className="rh-delete" type="button" onClick={() => setConfirm(p.id)}>
                        <Trash2 aria-hidden="true" size={14} /> Xóa
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
      {opened && (
        <PaperReader key={opened.id} paper={opened} sessionId={sessionId} onClose={closeReader} />
      )}
    </section>
  )
}
