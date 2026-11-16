import { useState } from 'react'
import { CheckCircle2, Crown, QrCode, X } from 'lucide-react'

import { authenticatedFetch } from '../../features/auth/services/sessionClient'
import './vietqr-upgrade.css'

const PLANS = [
  {
    id: 'pro_monthly',
    label: 'Pro Tháng',
    priceText: '149.000đ / tháng',
    perks: '150 lượt AI Socratic/ngày · Đầy đủ BCTC VN30 · Hồ sơ in A4',
  },
  {
    id: 'pro_semester',
    label: 'Pro Học kỳ (4 tháng)',
    priceText: '399.000đ / 4 tháng',
    perks: 'Tiết kiệm 33% cho sinh viên & học viên CFA · Đầy đủ tính năng Pro',
  },
]

export default function VietQrUpgradeModal({
  sessionId,
  subscription,
  onClose,
  onUpgraded,
}) {
  const [selectedPlan, setSelectedPlan] = useState('pro_monthly')
  const [checkout, setCheckout] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [successMsg, setSuccessMsg] = useState('')

  const isPro = subscription?.tier === 'pro'

  async function createCheckout() {
    try {
      setLoading(true)
      setError('')
      const res = await authenticatedFetch(
        '/api/v1/public/me/vietqr-checkout',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ plan_id: selectedPlan }),
        },
        sessionId,
      )
      const data = await res.json().catch(() => null)
      if (!res.ok) throw new Error(data?.detail || 'Không tạo được mã VietQR.')
      setCheckout(data)
    } catch (err) {
      setError(err.message || 'Lỗi tạo giao dịch VietQR.')
    } finally {
      setLoading(false)
    }
  }

  async function confirmPayment() {
    if (!checkout?.order_code) return
    try {
      setLoading(true)
      setError('')
      const res = await authenticatedFetch(
        '/api/v1/public/me/vietqr-confirm',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ order_code: checkout.order_code }),
        },
        sessionId,
      )
      const data = await res.json().catch(() => null)
      if (!res.ok) throw new Error(data?.detail || 'Không xác nhận được thanh toán.')
      if (data?.subscription) {
        onUpgraded?.(data.subscription)
      }
      setSuccessMsg('Đã kích hoạt gói Pro thành công!')
      setCheckout(null)
    } catch (err) {
      setError(err.message || 'Lỗi xác nhận thanh toán.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="vietqr-modal-backdrop" role="dialog" aria-modal="true" aria-label="Gói cước và nâng cấp VietQR">
      <div className="vietqr-modal-card">
        <div className="vietqr-modal-head">
          <div>
            <h2 style={{ margin: 0, fontSize: '1.1rem', display: 'flex', alignItems: 'center', gap: 8 }}>
              <Crown size={18} />
              <span>Gói tài khoản Northstar Finance Lab</span>
            </h2>
            <p style={{ margin: '4px 0 0', fontSize: '0.84rem', color: 'var(--ink-muted)' }}>
              Gói hiện tại: <strong>{subscription?.plan_label || 'Miễn phí'}</strong> ({subscription?.daily_ai_quota ?? 5} lượt AI/ngày · {subscription?.bctc_cases_limit ?? 2} case BCTC)
            </p>
          </div>
          <button type="button" className="lhc-btn lhc-btn--outline" onClick={onClose} aria-label="Đóng hộp thoại">
            <X size={16} />
          </button>
        </div>

        {successMsg ? (
          <div role="status" style={{ padding: 12, borderRadius: 10, background: 'rgba(16, 185, 129, 0.14)', color: '#10b981', display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600 }}>
            <CheckCircle2 size={18} />
            <span>{successMsg}</span>
          </div>
        ) : null}

        {error ? (
          <div role="alert" style={{ padding: 10, borderRadius: 10, background: 'rgba(239, 68, 68, 0.14)', color: '#ef4444', fontSize: '0.84rem' }}>
            {error}
          </div>
        ) : null}

        {!isPro ? (
          <>
            <div className="vietqr-modal-plans">
              {PLANS.map((plan) => (
                <button
                  key={plan.id}
                  type="button"
                  className={`vietqr-plan-card ${selectedPlan === plan.id ? 'is-selected' : ''}`}
                  onClick={() => {
                    setSelectedPlan(plan.id)
                    setCheckout(null)
                  }}
                >
                  <strong>{plan.label}</strong>
                  <span style={{ color: 'var(--accent, #0d9488)', fontWeight: 700 }}>{plan.priceText}</span>
                  <span style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>{plan.perks}</span>
                </button>
              ))}
            </div>

            {!checkout ? (
              <button
                type="button"
                data-testid="vietqr-checkout-btn"
                className="lhc-btn lhc-btn--primary"
                onClick={createCheckout}
                disabled={loading}
              >
                <QrCode size={16} />
                <span>{loading ? 'Đang tạo mã VietQR...' : 'Tạo mã VietQR thanh toán'}</span>
              </button>
            ) : (
              <div className="vietqr-qr-box">
                <img src={checkout.qr_svg_data_url} alt="Mã QR chuyển khoản VietQR" />
                <div style={{ flex: 1, minWidth: 200, display: 'flex', flexDirection: 'column', gap: 4, fontSize: '0.82rem' }}>
                  <strong>{checkout.bank_name}</strong>
                  <span>Số tài khoản: <strong>{checkout.account_number}</strong></span>
                  <span>Chủ TK: <strong>{checkout.account_holder}</strong></span>
                  <span>Số tiền: <strong>{Number(checkout.amount_vnd || 0).toLocaleString('vi-VN')}đ</strong></span>
                  <span>Nội dung CK: <strong>{checkout.transfer_content}</strong></span>
                  <button
                    type="button"
                    data-testid="vietqr-confirm-btn"
                    className="lhc-btn lhc-btn--primary"
                    style={{ marginTop: 8 }}
                    onClick={confirmPayment}
                    disabled={loading}
                  >
                    <CheckCircle2 size={15} />
                    <span>{loading ? 'Đang kích hoạt...' : 'Xác nhận đã chuyển khoản'}</span>
                  </button>
                </div>
              </div>
            )}
          </>
        ) : (
          <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--ink-muted)' }}>
            Tài khoản của bạn đang ở gói <strong>Pro</strong> với 150 lượt AI Socratic/ngày và không giới hạn thực hành BCTC VN30.
          </p>
        )}
      </div>
    </div>
  )
}
