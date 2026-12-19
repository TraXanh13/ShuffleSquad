import { useCallback, useEffect, useState } from 'react'
import { BrowserRouter, Link, Route, Routes } from 'react-router-dom'
import { useAuth } from './features/auth/useAuth'
import { SetupPanel } from './features/setup/SetupPanel'
import { ShufflePanel } from './features/shuffle/ShufflePanel'
import { EditParticipantCard } from './features/setup/EditParticipantCard'
import type { ParticipantRow, SeasonGroup, Team } from './features/setup/types'
import { supabase } from './lib/supabase'
import { AuthPage } from './pages/AuthPage'

function OverviewHome() {
  const { user, loading: authLoading } = useAuth()
  const [groups, setGroups] = useState<SeasonGroup[]>([])
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null)
  const [teams, setTeams] = useState<Team[]>([])
  const [participants, setParticipants] = useState<ParticipantRow[]>([])
  const [dbError, setDbError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [showSetup, setShowSetup] = useState(false)
  const [editingParticipantId, setEditingParticipantId] = useState<string | null>(null)

  const loadData = useCallback(async (preferredGroupId?: string | null) => {
    setDbError(null)
    const { data: groupData, error: groupErr } = await supabase
      .from('season_groups')
      .select('id, name, description, start_date, end_date, is_active')
      .order('created_at', { ascending: false })

    if (groupErr) {
      setDbError(groupErr.message)
      setLoading(false)
      return
    }

    const list = (groupData ?? []) as SeasonGroup[]
    setGroups(list)

    const targetId =
      preferredGroupId && list.some((g) => g.id === preferredGroupId)
        ? preferredGroupId
        : (list.find((g) => g.is_active)?.id ?? list[0]?.id ?? null)

    setSelectedGroupId(targetId)

    if (!targetId) {
      setTeams([])
      setParticipants([])
      setLoading(false)
      return
    }

    const [teamRes, partRes] = await Promise.all([
      supabase
        .from('teams')
        .select('id, season_group_id, name, description')
        .eq('season_group_id', targetId)
        .order('created_at', { ascending: true }),
      supabase
        .from('participants')
        .select(
          'id, season_group_id, player_id, is_sub, is_active, players(id, first_name, last_name, is_female, positions)'
        )
        .eq('season_group_id', targetId)
        .order('created_at', { ascending: true }),
    ])

    if (teamRes.error) setDbError(teamRes.error.message)
    else setTeams((teamRes.data ?? []) as Team[])

    if (partRes.error) setDbError(partRes.error.message)
    else setParticipants((partRes.data ?? []) as unknown as ParticipantRow[])

    setLoading(false)
  }, [])

  useEffect(() => {
    void loadData(selectedGroupId)
  }, [loadData, selectedGroupId])

  const activeGroup = groups.find((g) => g.id === selectedGroupId) ?? null

  return (
    <main className="mx-auto min-h-screen max-w-2xl px-4 py-8 text-white">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">SquadSpin</h1>
          <p className="text-sm text-slate-400">
            {authLoading
              ? 'Checking session...'
              : user
                ? `Edit mode: ${user.email}`
                : 'Read-only mode'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {user && (
            <button
              type="button"
              onClick={() => setShowSetup((v) => !v)}
              className="rounded-lg border border-sky-500/40 bg-sky-500/15 px-3 py-2 text-sm font-medium text-sky-300 hover:bg-sky-500/25"
            >
              {showSetup ? 'Hide Setup' : '+ Setup'}
            </button>
          )}
          <Link
            to="/auth"
            state={{ from: '/' }}
            className="rounded-lg bg-slate-800 px-4 py-2 text-sm font-medium hover:bg-slate-700"
          >
            {user ? 'Account' : 'Sign In'}
          </Link>
        </div>
      </header>

      {dbError && (
        <p className="mb-4 rounded-lg border border-red-500/40 bg-red-950/50 px-3 py-2 text-sm text-red-200">
          {dbError}
        </p>
      )}

      {/* Season Group Switcher */}
      {groups.length > 0 && (
        <div className="mb-4 flex items-center gap-2">
          <label htmlFor="group-select" className="text-xs text-slate-400">
            Season Group
          </label>
          <select
            id="group-select"
            value={selectedGroupId ?? ''}
            onChange={(e) => setSelectedGroupId(e.target.value)}
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-white"
          >
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
        </div>
      )}

      {user && showSetup && (
        <div className="mb-6">
          <SetupPanel
            activeGroup={activeGroup}
            onChanged={() => void loadData(selectedGroupId)}
            onSelectGroup={(id) => setSelectedGroupId(id)}
          />
        </div>
      )}

      {loading ? (
        <p className="text-sm text-slate-400">Loading season data...</p>
      ) : !activeGroup ? (
        <div className="rounded-xl border border-slate-800 bg-slate-950 p-5 text-sm text-slate-400">
          No season groups yet. {user ? 'Click + Setup above to create one.' : 'Sign in to create one.'}
        </div>
      ) : (
        <div className="space-y-4">
          <section className="rounded-xl border border-slate-800 bg-slate-950 p-4">
            <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
              Teams ({teams.length})
            </h2>
            {teams.length === 0 ? (
              <p className="text-sm text-slate-400">No teams added yet.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {teams.map((t) => (
                  <span
                    key={t.id}
                    className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-sm font-medium"
                  >
                    {t.name}
                  </span>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-xl border border-slate-800 bg-slate-950 p-4">
            <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
              Roster ({participants.length})
            </h2>
            {participants.length === 0 ? (
              <p className="text-sm text-slate-400">No players enrolled yet.</p>
            ) : (
              <ul className="divide-y divide-slate-800 text-sm">
                {participants.map((row) => {
                  const p = row.players
                  if (!p) return null
                  return (
                    <li key={row.id} className="py-2">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <span className="font-medium text-white">
                            {p.first_name} {p.last_name ?? ''}
                          </span>
                          {p.positions && p.positions.length > 0 && (
                            <span className="ml-2 text-xs text-slate-400">
                              {p.positions.join(', ')}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 text-xs">
                          {p.is_female && (
                            <span className="rounded bg-pink-500/15 px-2 py-0.5 text-pink-300">
                              F
                            </span>
                          )}
                          {row.is_sub && (
                            <span className="rounded bg-amber-500/15 px-2 py-0.5 text-amber-300">
                              Sub
                            </span>
                          )}
                          {!row.is_active && (
                            <span className="rounded bg-slate-700 px-2 py-0.5 text-slate-300">
                              Inactive
                            </span>
                          )}
                          {user && (
                            <button
                              type="button"
                              onClick={() =>
                                setEditingParticipantId((cur) =>
                                  cur === row.id ? null : row.id
                                )
                              }
                              className="rounded border border-slate-700 bg-slate-900 px-2 py-0.5 text-slate-200 hover:border-sky-400"
                            >
                              Edit
                            </button>
                          )}
                        </div>
                      </div>

                      {user && editingParticipantId === row.id && (
                        <EditParticipantCard
                          participant={row}
                          onClose={() => setEditingParticipantId(null)}
                          onSaved={() => void loadData(selectedGroupId)}
                        />
                      )}
                    </li>
                  )
                })}
              </ul>
            )}
          </section>

          <section className="rounded-xl border border-slate-800 bg-slate-950 p-4">
            <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
              Roster ({participants.length})
            </h2>
            {/* ...existing roster list... */}
          </section>

          {/* Add ShufflePanel right here */}
          <ShufflePanel
            groupName={activeGroup.name}
            teams={teams}
            participants={participants}
            canEdit={Boolean(user)}
          />
        </div>
      )}
    </main>
  )
}

export function App() {
  return (
    <BrowserRouter>
      <div className="min-h-screen bg-slate-900">
        <Routes>
          <Route path="/" element={<OverviewHome />} />
          <Route path="/auth" element={<AuthPage />} />
        </Routes>
      </div>
    </BrowserRouter>
  )
}

export default App