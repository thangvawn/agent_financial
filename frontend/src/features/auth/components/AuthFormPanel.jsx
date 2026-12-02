import { AnimatePresence, motion } from 'framer-motion'
import { AlertCircle, ArrowLeft, Eye, EyeOff } from 'lucide-react'
import NorthstarLogo from '../../../shared/components/NorthstarLogo'
import './auth-controls.css'

export default function AuthFormPanel({
  mode, isRegister, isLoading, error, forgotNotice,
  googleClientId, googleButtonRef, fields, onFieldChange,
  showPassword, onTogglePassword, onSubmit, onNavigateHome,
  onSwitchMode, onToggleForgot, onOpenLegal,
}) {
  return (
    <div className="auth-form-pane">
      <div className="auth-form-pane__top">
        <button type="button" onClick={onNavigateHome} aria-label="Về trang chủ" className="auth-brand-btn">
          <NorthstarLogo size={26} animated={false} />
        </button>
        <button type="button" onClick={onNavigateHome} id="auth-back-btn" className="auth-back-link">
          <ArrowLeft size={14} aria-hidden="true" />
          <span>Về trang chủ</span>
        </button>
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={mode}
          className="auth-form-box"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.2, ease: 'easeOut' }}
        >
          <header className="auth-form-box__head">
            <h2>{isRegister ? 'Tạo tài khoản' : 'Chào mừng trở lại'}</h2>
            <p>
              {isRegister
                ? (googleClientId ? 'Dùng Google hoặc email của bạn để bắt đầu' : 'Nhập thông tin bên dưới để bắt đầu miễn phí')
                : (googleClientId ? 'Đăng nhập bằng Google hoặc email của bạn' : 'Đăng nhập bằng email để mở không gian Northstar')}
            </p>
          </header>

          {googleClientId ? (
            <>
              <div className="auth-google-slot" ref={googleButtonRef} aria-label="Đăng nhập bằng Google" />
              <div className="auth-divider" aria-hidden="true"><span>hoặc</span></div>
            </>
          ) : null}

          <form className="auth-form" onSubmit={onSubmit} noValidate>
            {isRegister ? (
              <div className="auth-field">
                <label htmlFor="auth-name">Họ và tên</label>
                <input
                  id="auth-name" type="text" placeholder="Nguyễn Văn A" value={fields.name}
                  onChange={(e) => onFieldChange('name', e.target.value)} autoComplete="name" required
                />
              </div>
            ) : null}

            <div className="auth-field">
              <label htmlFor="auth-email">Email</label>
              <input
                id="auth-email" type="email" placeholder="you@example.com" value={fields.email}
                onChange={(e) => onFieldChange('email', e.target.value)} autoComplete="email" required
              />
            </div>

            <div className="auth-field">
              <div className="auth-field__row">
                <label htmlFor="auth-password">Mật khẩu</label>
                {!isRegister ? (
                  <button type="button" id="auth-forgot-btn" onClick={onToggleForgot} className="auth-inline-link">
                    Quên mật khẩu?
                  </button>
                ) : null}
              </div>
              <div className="auth-password-wrap">
                <input
                  id="auth-password" type={showPassword ? 'text' : 'password'} placeholder="Tối thiểu 8 ký tự"
                  value={fields.password} onChange={(e) => onFieldChange('password', e.target.value)}
                  autoComplete={isRegister ? 'new-password' : 'current-password'} required minLength={8}
                />
                <button
                  type="button" onClick={onTogglePassword} className="auth-eye-btn"
                  aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            {isRegister ? (
              <div className="auth-field">
                <label htmlFor="auth-confirm-password">Xác nhận mật khẩu</label>
                <input
                  id="auth-confirm-password" type={showPassword ? 'text' : 'password'} placeholder="Nhập lại mật khẩu"
                  value={fields.confirmPassword} onChange={(e) => onFieldChange('confirmPassword', e.target.value)}
                  autoComplete="new-password" required minLength={8}
                />
              </div>
            ) : null}

            {isRegister ? (
              <label htmlFor="auth-terms" className="auth-terms">
                <input
                  id="auth-terms" type="checkbox" checked={fields.agreedTerms}
                  onChange={(e) => onFieldChange('agreedTerms', e.target.checked)}
                />
                <span>
                  Tôi đồng ý với{' '}
                  <button type="button" onClick={() => onOpenLegal('terms')} className="auth-underline-link">
                    Điều khoản sử dụng
                  </button>{' '}
                  và{' '}
                  <button type="button" onClick={() => onOpenLegal('privacy')} className="auth-underline-link">
                    Chính sách bảo mật
                  </button>.
                </span>
              </label>
            ) : null}

            {error ? (
              <div className="auth-alert auth-alert--error" role="alert">
                <AlertCircle size={15} aria-hidden="true" />
                <span>{error}</span>
              </div>
            ) : null}

            {forgotNotice && !isRegister ? (
              <p role="status" className="auth-alert auth-alert--info">{forgotNotice}</p>
            ) : null}

            <button type="submit" disabled={isLoading} id="auth-submit-btn" className="auth-submit-btn">
              {isLoading ? (
                <>
                  <span className="auth-spinner" aria-hidden="true" />
                  <span>Đang xử lý...</span>
                </>
              ) : isRegister ? 'Tiếp tục với Email' : 'Đăng nhập'}
            </button>
          </form>

          <p className="auth-switch-row">
            {isRegister ? 'Đã có tài khoản? ' : 'Chưa có tài khoản? '}
            <button type="button" onClick={onSwitchMode} id="auth-toggle-mode-btn" className="auth-underline-link auth-underline-link--strong">
              {isRegister ? 'Đăng nhập' : 'Tạo tài khoản'}
            </button>
          </p>
        </motion.div>
      </AnimatePresence>
    </div>
  )
}
