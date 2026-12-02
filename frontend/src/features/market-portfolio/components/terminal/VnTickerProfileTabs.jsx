function safeHttpUrl(rawUrl, allowBareDomain = false) {
  const value = String(rawUrl || '').trim()
  if (!value) return null
  if (/^https?:\/\//i.test(value)) return value
  if (allowBareDomain && !/^[a-z][a-z0-9+.-]*:/i.test(value)) return `https://${value}`
  return null
}

export function VnTickerNewsTab({ loadingNews, news }) {
  return (
    <div className="gt-ticker-news-tab">
      {loadingNews ? (
        <div style={{ color: 'var(--ink-muted)', padding: '24px 0', textAlign: 'center' }}>Đang tải tin tức...</div>
      ) : news.length === 0 ? (
        <div style={{ color: 'var(--ink-muted)', padding: '24px 0', textAlign: 'center' }}>Không có tin tức nào về mã này gần đây.</div>
      ) : (
        <div className="gt-news-list" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {news.map((item, idx) => {
            const newsHref = safeHttpUrl(item.url)
            return (
              <div key={idx} className="gt-news-row" style={{ display: 'grid', gridTemplateColumns: '60px 1fr', gap: '16px', paddingBottom: '16px', borderBottom: '1px solid var(--line-subtle)' }}>
                <div className="gt-news-img" style={{ background: 'var(--surface-alt)', borderRadius: '8px', height: '50px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '20px' }}>
                  📰
                </div>
                <div>
                  <h4 style={{ margin: '0 0 4px', fontSize: '14px', fontWeight: '600' }}>
                    {newsHref ? (
                      <a href={newsHref} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--ink)', textDecoration: 'none' }} className="gt-news-link">
                        {item.title}
                      </a>
                    ) : (
                      <span style={{ color: 'var(--ink)' }}>{item.title}</span>
                    )}
                  </h4>
                  <p style={{ margin: '0 0 6px', fontSize: '12px', color: 'var(--ink-muted)', lineHeight: '1.4' }}>{item.summary}</p>
                  <div style={{ fontSize: '11px', color: 'var(--ink-subtle)' }}>
                    <span>{item.source}</span>
                    <span style={{ margin: '0 6px' }}>•</span>
                    <span>{(item.published_at || item.publishedAt) ? new Date(item.published_at || item.publishedAt).toLocaleDateString('vi-VN') : 'Chưa rõ ngày'}</span>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

export function VnTickerProfileTab({ profile }) {
  return (
    <div className="gt-ticker-profile-tab" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div className="gt-detail-card" style={{ marginBottom: 0 }}>
        <h3>Thông tin cơ bản</h3>
        <div className="gt-stat-list">
          <div className="gt-stat-row"><span>Người đại diện (CEO)</span><span>{profile?.ceo_name || 'N/A'}</span></div>
          <div className="gt-stat-row"><span>Ngày niêm yết</span><span>{profile?.listing_date ? String(profile.listing_date) : 'N/A'}</span></div>
          <div className="gt-stat-row"><span>Ngày thành lập</span><span>{profile?.founded_date ? String(profile.founded_date) : 'N/A'}</span></div>
          <div className="gt-stat-row"><span>Vốn điều lệ (Tỷ VNĐ)</span><span className="num">{profile?.charter_capital ? Number(profile.charter_capital).toLocaleString('vi-VN') : 'N/A'}</span></div>
          <div className="gt-stat-row"><span>Cổ phiếu niêm yết</span><span className="num">{profile?.listed_volume ? Number(profile.listed_volume).toLocaleString('vi-VN') : 'N/A'}</span></div>
          <div className="gt-stat-row"><span>Cổ phiếu lưu hành</span><span className="num">{profile?.outstanding_shares ? Number(profile.outstanding_shares).toLocaleString('vi-VN') : 'N/A'}</span></div>
          <div className="gt-stat-row">
            <span>Tỷ lệ Free Float</span>
            <span className="num">{(profile?.free_float_percentage != null && Number(profile.free_float_percentage) <= 100) ? `${Number(profile.free_float_percentage).toFixed(1)}%` : '—'}</span>
          </div>
          <div className="gt-stat-row">
            <span>Website</span>
            <span>
              {safeHttpUrl(profile?.website, true) ? (
                <a href={safeHttpUrl(profile.website, true)} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--gt-accent)', textDecoration: 'none' }}>
                  {profile.website}
                </a>
              ) : 'N/A'}
            </span>
          </div>
          <div className="gt-stat-row"><span>Số điện thoại</span><span>{profile?.phone || 'N/A'}</span></div>
          <div className="gt-stat-row"><span>Địa chỉ</span><span style={{ maxWidth: '60%', textAlign: 'right', fontSize: '12px' }}>{profile?.address || 'N/A'}</span></div>
        </div>
      </div>
      <div className="gt-detail-card">
        <h3>Mô tả doanh nghiệp</h3>
        <p style={{ fontSize: '13px', lineHeight: '1.6', color: 'var(--ink-muted)', whiteSpace: 'pre-line', margin: 0 }}>
          {profile?.business_model || 'Không có mô tả chi tiết cho doanh nghiệp này.'}
        </p>
      </div>
    </div>
  )
}

export function VnTickerShareholdersTab({ loadingShareholders, shareholders }) {
  return (
    <div className="gt-ticker-shareholders-tab">
      <div className="gt-detail-card">
        <h3>Cổ đông lớn</h3>
        {shareholders?.source_label && <p><a href={shareholders.source_url} target="_blank" rel="noreferrer">{shareholders.source_label}</a></p>}
        {loadingShareholders ? (
          <div style={{ color: 'var(--ink-muted)', padding: '16px 0', textAlign: 'center' }}>Đang tải danh sách cổ đông...</div>
        ) : !shareholders?.shareholders?.length ? (
          <div style={{ color: 'var(--ink-muted)', padding: '16px 0', textAlign: 'center' }}>Không tìm thấy thông tin cổ đông lớn.</div>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: '8px' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--line-strong)', textAlign: 'left' }}>
                <th style={{ padding: '8px 4px', fontSize: '11px', color: 'var(--ink-subtle)', fontWeight: '600' }}>Tên Cổ Đông</th>
                <th style={{ padding: '8px 4px', fontSize: '11px', color: 'var(--ink-subtle)', fontWeight: '600', textAlign: 'right' }}>Số Cổ Phiếu</th>
                <th style={{ padding: '8px 4px', fontSize: '11px', color: 'var(--ink-subtle)', fontWeight: '600', textAlign: 'right' }}>Tỷ Lệ Sở Hữu</th>
              </tr>
            </thead>
            <tbody>
              {shareholders.shareholders.map((sh, idx) => (
                <tr key={idx} style={{ borderBottom: '1px solid var(--line-subtle)' }}>
                  <td style={{ padding: '8px 4px', fontSize: '13px', color: 'var(--ink)' }}>{sh.name}</td>
                  <td style={{ padding: '8px 4px', fontSize: '13px', color: 'var(--ink)', textAlign: 'right' }} className="num">
                    {sh.shares_owned ? sh.shares_owned.toLocaleString('vi-VN') : '-'}
                  </td>
                  <td style={{ padding: '8px 4px', fontSize: '13px', color: 'var(--gt-accent)', textAlign: 'right', fontWeight: '600' }} className="num">
                    {sh.ownership_percentage ? `${sh.ownership_percentage}%` : '-'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}

