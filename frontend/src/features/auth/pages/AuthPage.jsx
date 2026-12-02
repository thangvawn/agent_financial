import { useState, useCallback, useEffect, useRef } from 'react'

import { useAuth } from '..'
import AuthFormPanel from '../components/AuthFormPanel'
import AuthLegalModal from '../components/AuthLegalModal'
import AuthShowcasePanel from '../components/AuthShowcasePanel'
import './auth.css'

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || ''

let googleIdentityScriptPromise = null

function loadGoogleIdentityScript() {
  if (typeof window === 'undefined') return Promise.reject(new Error('Browser unavailable'))
  if (window.google?.accounts?.id) return Promise.resolve()
  if (!googleIdentityScriptPromise) {
    googleIdentityScriptPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script')
      script.src = 'https://accounts.google.com/gsi/client'
      script.async = true
      script.defer = true
      script.onload = resolve
      script.onerror = () => {
        googleIdentityScriptPromise = null
        script.remove()
        reject(new Error('Không tải được Google Identity Services.'))
      }
      document.head.appendChild(script)
    })
  }
  return googleIdentityScriptPromise
}

export default function AuthPage({ mode = 'login', onAuthSuccess, onNavigateHome, onSwitchMode }) {
  const isRegister = mode === 'register'
  const { login, loginWithGoogle, register, isLoading, error, setError } = useAuth()
  const googleButtonRef = useRef(null)

  const [fields, setFields] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
    agreedTerms: false,
  })
  const [showPassword, setShowPassword] = useState(false)
  const [forgotNotice, setForgotNotice] = useState('')
  const [legalModal, setLegalModal] = useState('')

  const handleFieldChange = useCallback((key, value) => {
    setFields((prev) => ({ ...prev, [key]: value }))
  }, [])

  useEffect(() => {
    let cancelled = false
    if (!GOOGLE_CLIENT_ID || !googleButtonRef.current) return undefined

    loadGoogleIdentityScript()
      .then(() => {
        if (cancelled || !window.google?.accounts?.id || !googleButtonRef.current) return
        googleButtonRef.current.innerHTML = ''
        window.google.accounts.id.initialize({
          client_id: GOOGLE_CLIENT_ID,
          callback: async (response) => {
            try {
              if (!response?.credential) {
                setError('Không nhận được thông tin xác thực từ Google.')
                return
              }
              const result = await loginWithGoogle(response.credential)
              if (result) onAuthSuccess?.(result)
            } catch (err) {
              if (!cancelled) setError(err.message || 'Đăng nhập Google không thành công.')
            }
          },
        })
        window.google.accounts.id.renderButton(googleButtonRef.current, {
          theme: 'outline',
          size: 'large',
          type: 'standard',
          shape: 'rectangular',
          text: isRegister ? 'signup_with' : 'signin_with',
          logo_alignment: 'left',
          width: googleButtonRef.current.getBoundingClientRect().width || 360,
        })
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || 'Không tải được đăng nhập Google.')
      })

    return () => {
      cancelled = true
    }
  }, [isRegister, loginWithGoogle, onAuthSuccess, setError])

  const handleSubmit = useCallback(
    async (event) => {
      event.preventDefault()
      setError('')
      setForgotNotice('')

      const result = isRegister
        ? fields.agreedTerms
          ? await register(fields.name, fields.email, fields.password, fields.confirmPassword)
          : (setError('Vui lòng đồng ý với điều khoản sử dụng.'), null)
        : await login(fields.email, fields.password)

      if (result) onAuthSuccess?.(result)
    },
    [isRegister, fields, login, register, onAuthSuccess, setError],
  )

  const handleSwitchMode = useCallback(() => {
    setError('')
    setForgotNotice('')
    onSwitchMode?.(isRegister ? 'login' : 'register')
  }, [isRegister, onSwitchMode, setError])

  const handleToggleForgot = useCallback(() => {
    setForgotNotice((prev) =>
      prev
        ? ''
        : 'Liên hệ quản trị viên workspace hoặc tạo tài khoản mới để tiếp tục truy cập phiên bản hiện tại.',
    )
  }, [])

  return (
    <>
      <section
        className="auth-page"
        aria-label={isRegister ? 'Đăng ký tài khoản' : 'Đăng nhập tài khoản'}
      >
        <AuthShowcasePanel />
        <AuthFormPanel
          mode={mode}
          isRegister={isRegister}
          isLoading={isLoading}
          error={error}
          forgotNotice={forgotNotice}
          googleClientId={GOOGLE_CLIENT_ID}
          googleButtonRef={googleButtonRef}
          fields={fields}
          onFieldChange={handleFieldChange}
          showPassword={showPassword}
          onTogglePassword={() => setShowPassword((prev) => !prev)}
          onSubmit={handleSubmit}
          onNavigateHome={onNavigateHome}
          onSwitchMode={handleSwitchMode}
          onToggleForgot={handleToggleForgot}
          onOpenLegal={setLegalModal}
        />
      </section>
      <AuthLegalModal legalModal={legalModal} onClose={() => setLegalModal('')} />
    </>
  )
}
