import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'

type Mode = 'signIn' | 'requestCode' | 'resetPassword'

const MIN_PASSWORD_LENGTH = 6

const inputClass =
  'w-full bg-[#1c140d]/60 border border-[#3a2a1d] focus:border-[#d98b4f] focus:ring-4 focus:ring-[#d98b4f]/20 rounded-xl px-4 py-3 text-sm text-[#f6ecdd] placeholder-[#f6ecdd]/40 font-semibold transition-all outline-none'
const labelClass = 'block text-xs font-bold text-[#f6ecdd]/80 uppercase tracking-wider mb-2'
const linkClass = 'text-sm font-bold text-[#d98b4f] hover:text-[#f6ecdd] transition-colors'

const subtitles: Record<Mode, string> = {
  signIn: 'Sign in to your account',
  requestCode: 'Reset your password',
  resetPassword: 'Enter the code and choose a new password',
}

const submitLabels: Record<Mode, string> = {
  signIn: 'Sign in',
  requestCode: 'Send code',
  resetPassword: 'Set new password',
}

const Login = () => {
  const navigate = useNavigate()
  const [mode, setMode] = useState<Mode>('signIn')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  // Set once the code is accepted, so a failed password update can be retried without reusing the code.
  const [codeVerified, setCodeVerified] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)

  const switchMode = (next: Mode) => {
    setMode(next)
    setError(null)
    setMessage(null)
    setCode('')
    setNewPassword('')
    setConfirmPassword('')
    setCodeVerified(false)
  }

  const sendCode = async () => {
    const { error } = await supabase.auth.resetPasswordForEmail(email)
    if (error) throw error
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)
    setMessage(null)

    try {
      if (mode === 'signIn') {
        const { error } = await supabase.auth.signInWithPassword({ email, password })
        if (error) throw error
        navigate('/modules')
      } else if (mode === 'requestCode') {
        await sendCode()
        switchMode('resetPassword')
        setMessage(`If an account exists for ${email}, a code has been sent to it.`)
      } else {
        if (newPassword.length < MIN_PASSWORD_LENGTH) {
          throw new Error(`Password must be at least ${MIN_PASSWORD_LENGTH} characters.`)
        }
        if (newPassword !== confirmPassword) {
          throw new Error('Passwords do not match.')
        }
        if (!codeVerified) {
          const { error } = await supabase.auth.verifyOtp({ email, token: code.trim(), type: 'recovery' })
          if (error) throw error
          setCodeVerified(true)
        }
        const { error } = await supabase.auth.updateUser({ password: newPassword })
        if (error) throw error
        navigate('/modules')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const handleResend = async () => {
    setLoading(true)
    setError(null)
    setMessage(null)
    try {
      await sendCode()
      setCodeVerified(false)
      setMessage('A new code has been sent.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send a new code.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-[#1c140d] relative overflow-hidden">
      {/* Background decoration */}
      <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] rounded-full bg-[#d98b4f] opacity-5 blur-[100px]"></div>
      <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] rounded-full bg-white opacity-5 blur-[100px]"></div>

      <div className="w-full max-w-md z-10">
        <div className="bg-[rgba(58,42,29,0.7)] backdrop-blur-xl border border-[#3a2a1d] p-8 sm:p-10 rounded-[2rem] shadow-[0_8px_32px_rgba(0,0,0,0.4)]">
          <div className="text-center mb-8">
            <h1 className="text-3xl font-extrabold text-[#f6ecdd] tracking-tight mb-2">Quicky</h1>
            <p className="text-sm font-semibold text-[#f6ecdd]/60">{subtitles[mode]}</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5 flex flex-col">
            <div>
              <label className={labelClass}>Email address</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={`${inputClass} disabled:opacity-60`}
                placeholder="you@example.com"
                disabled={mode === 'resetPassword'}
                required
              />
            </div>

            {mode === 'signIn' && (
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className={`${labelClass} mb-0`}>Password</label>
                  <button type="button" onClick={() => switchMode('requestCode')} className="text-xs font-bold text-[#d98b4f] hover:text-[#f6ecdd] transition-colors">
                    Forgot password?
                  </button>
                </div>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className={inputClass}
                  placeholder="••••••••"
                  required
                />
              </div>
            )}

            {mode === 'resetPassword' && (
              <>
                <div>
                  <label className={labelClass}>Code from email</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    className={`${inputClass} tracking-[0.4em] text-center disabled:opacity-60`}
                    placeholder="123456"
                    disabled={codeVerified}
                    required
                  />
                </div>
                <div>
                  <label className={labelClass}>New password</label>
                  <input
                    type="password"
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className={inputClass}
                    placeholder="••••••••"
                    required
                  />
                </div>
                <div>
                  <label className={labelClass}>Confirm new password</label>
                  <input
                    type="password"
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className={inputClass}
                    placeholder="••••••••"
                    required
                  />
                </div>
              </>
            )}

            {error && (
              <div className="p-3 rounded-lg bg-red-900/20 border border-red-900/50">
                <p className="text-sm font-semibold text-red-400 text-center">{error}</p>
              </div>
            )}

            {message && (
              <div className="p-3 rounded-lg bg-emerald-900/20 border border-emerald-900/50">
                <p className="text-sm font-semibold text-emerald-400 text-center">{message}</p>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="btn mt-2 w-full"
            >
              {loading ? (
                <div className="w-5 h-5 border-2 border-[#1c140d] border-t-transparent rounded-full animate-spin"></div>
              ) : (
                submitLabels[mode]
              )}
            </button>
          </form>

          {mode !== 'signIn' && (
            <div className="mt-8 flex flex-col items-center gap-3">
              {mode === 'resetPassword' && !codeVerified && (
                <button type="button" onClick={handleResend} disabled={loading} className={`${linkClass} disabled:opacity-60`}>
                  Send a new code
                </button>
              )}
              <button type="button" onClick={() => switchMode('signIn')} className={linkClass}>
                Back to sign in
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default Login
