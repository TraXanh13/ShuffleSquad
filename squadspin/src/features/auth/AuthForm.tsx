import { useState, type FormEvent } from 'react'
import { supabase } from '../../lib/supabase'

type AuthFormProps = {
    onSuccess?: () => void
}

export function AuthForm({ onSuccess }: AuthFormProps) {
    const [mode, setMode] = useState<'signin' | 'signup'>('signin')
    const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')
    const [submitting, setSubmitting] = useState(false)
    const [errorMsg, setErrorMsg] = useState<string | null>(null)
    const [infoMsg, setInfoMsg] = useState<string | null>(null)

    async function handleSubmit(e: FormEvent) {
        e.preventDefault()
        setErrorMsg(null)
        setInfoMsg(null)
        setSubmitting(true)

        try {
            if (mode === 'signin') {
                const { error } = await supabase.auth.signInWithPassword({
                    email: email.trim(),
                    password,
                })
                if (error) throw error
                onSuccess?.()
            } else {
                const { data, error } = await supabase.auth.signUp({
                    email: email.trim(),
                    password,
                })
                if (error) throw error
                if (data.session) {
                    onSuccess?.()
                } else {
                    setInfoMsg('Check your email to confirm your account, then sign in.')
                }
            }
        } catch (err) {
            setErrorMsg(err instanceof Error ? err.message : 'Authentication failed.')
        } finally {
            setSubmitting(false)
        }
    }

    return (
        <form onSubmit={handleSubmit} className="space-y-4">
            <div className="flex gap-2 rounded-lg bg-slate-900 p-1">
                <button
                    type="button"
                    onClick={() => {
                        setMode('signin')
                        setErrorMsg(null)
                        setInfoMsg(null)
                    }}
                    className={`flex-1 rounded-md py-2 text-sm font-medium ${mode === 'signin'
                            ? 'bg-slate-700 text-white'
                            : 'text-slate-400 hover:text-white'
                        }`}
                >
                    Sign In
                </button>
                <button
                    type="button"
                    onClick={() => {
                        setMode('signup')
                        setErrorMsg(null)
                        setInfoMsg(null)
                    }}
                    className={`flex-1 rounded-md py-2 text-sm font-medium ${mode === 'signup'
                            ? 'bg-slate-700 text-white'
                            : 'text-slate-400 hover:text-white'
                        }`}
                >
                    Sign Up
                </button>
            </div>

            <label className="block space-y-1 text-sm">
                <span className="text-slate-300">Email</span>
                <input
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white outline-none focus:border-sky-400"
                    placeholder="captain@example.com"
                />
            </label>

            <label className="block space-y-1 text-sm">
                <span className="text-slate-300">Password</span>
                <input
                    type="password"
                    required
                    minLength={6}
                    autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white outline-none focus:border-sky-400"
                    placeholder="••••••••"
                />
            </label>

            {errorMsg && (
                <p className="rounded-lg border border-red-500/40 bg-red-950/50 px-3 py-2 text-sm text-red-200">
                    {errorMsg}
                </p>
            )}

            {infoMsg && (
                <p className="rounded-lg border border-emerald-500/40 bg-emerald-950/50 px-3 py-2 text-sm text-emerald-200">
                    {infoMsg}
                </p>
            )}

            <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-lg bg-sky-500 py-2.5 text-sm font-semibold text-slate-950 hover:bg-sky-400 disabled:opacity-50"
            >
                {submitting
                    ? 'Working...'
                    : mode === 'signin'
                        ? 'Sign In to Edit'
                        : 'Create Account'}
            </button>
        </form>
    )
}