import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { AuthForm } from '../features/auth/AuthForm'
import { useAuth } from '../features/auth/useAuth'

type LocationState = {
    from?: string
}

export function AuthPage() {
    const { user, loading, signOut } = useAuth()
    const navigate = useNavigate()
    const location = useLocation()
    const [signingOut, setSigningOut] = useState(false)

    const state = (location.state as LocationState | null) ?? null
    const destination = state?.from && state.from !== '/auth' ? state.from : '/'

    async function handleSignOut() {
        setSigningOut(true)
        try {
            await signOut()
        } finally {
            setSigningOut(false)
        }
    }

    return (
        <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 py-10">
            <div className="rounded-2xl border border-slate-800 bg-slate-950 p-6 text-white shadow-xl">
                <div className="mb-6 flex items-center justify-between">
                    <div>
                        <h1 className="text-xl font-bold tracking-tight">SquadSpin</h1>
                        <p className="text-sm text-slate-400">
                            Viewers can read; sign in to shuffle, sub, or score.
                        </p>
                    </div>
                    <Link
                        to="/"
                        className="text-sm text-sky-400 hover:text-sky-300 hover:underline"
                    >
                        Back
                    </Link>
                </div>

                {loading ? (
                    <p className="text-sm text-slate-400">Checking session...</p>
                ) : user ? (
                    <div className="space-y-4">
                        <div className="rounded-lg border border-slate-800 bg-slate-900 p-4 text-sm">
                            <p className="text-slate-400">Signed in as</p>
                            <p className="mt-1 font-medium text-white">{user.email}</p>
                        </div>
                        <div className="flex gap-3">
                            <button
                                type="button"
                                onClick={() => navigate(destination, { replace: true })}
                                className="flex-1 rounded-lg bg-sky-500 py-2.5 text-sm font-semibold text-slate-950 hover:bg-sky-400"
                            >
                                Continue
                            </button>
                            <button
                                type="button"
                                disabled={signingOut}
                                onClick={handleSignOut}
                                className="rounded-lg border border-slate-700 px-4 py-2.5 text-sm text-slate-200 hover:bg-slate-800 disabled:opacity-50"
                            >
                                {signingOut ? 'Signing out...' : 'Sign Out'}
                            </button>
                        </div>
                    </div>
                ) : (
                    <AuthForm onSuccess={() => navigate(destination, { replace: true })} />
                )}
            </div>
        </main>
    )
}