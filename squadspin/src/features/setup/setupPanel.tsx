import { useState, type FormEvent } from 'react'
import { supabase } from '../../lib/supabase'
import type { SeasonGroup } from './types'

type SetupPanelProps = {
    activeGroup: SeasonGroup | null
    onChanged: () => void
    onSelectGroup: (groupId: string) => void
}

const POSITION_OPTIONS = ['Setter', 'Outside', 'Middle', 'Opposite', 'Libero']

export function SetupPanel({
    activeGroup,
    onChanged,
    onSelectGroup,
}: SetupPanelProps) {
    // Season group form
    const [groupName, setGroupName] = useState('')
    const [groupDesc, setGroupDesc] = useState('')
    const [startDate, setStartDate] = useState(
        new Date().toISOString().slice(0, 10)
    )
    const [endDate, setEndDate] = useState(
        new Date(Date.now() + 90 * 86400000).toISOString().slice(0, 10)
    )

    // Team form
    const [teamName, setTeamName] = useState('')

    // Player + enroll form
    const [firstName, setFirstName] = useState('')
    const [lastName, setLastName] = useState('')
    const [isFemale, setIsFemale] = useState(false)
    const [isSub, setIsSub] = useState(false)
    const [positions, setPositions] = useState<string[]>([])

    const [busy, setBusy] = useState<string | null>(null)
    const [errorMsg, setErrorMsg] = useState<string | null>(null)
    const [okMsg, setOkMsg] = useState<string | null>(null)

    function togglePosition(pos: string) {
        setPositions((prev) =>
            prev.includes(pos) ? prev.filter((p) => p !== pos) : [...prev, pos]
        )
    }

    async function handleCreateGroup(e: FormEvent) {
        e.preventDefault()
        setErrorMsg(null)
        setOkMsg(null)
        setBusy('group')
        try {
            const { data, error } = await supabase
                .from('season_groups')
                .insert({
                    name: groupName.trim(),
                    description: groupDesc.trim() || null,
                    start_date: startDate,
                    end_date: endDate,
                    is_active: true,
                })
                .select('id')
                .single()

            if (error) throw error
            setGroupName('')
            setGroupDesc('')
            setOkMsg('Season group created.')
            onChanged()
            if (data?.id) onSelectGroup(data.id)
        } catch (err) {
            setErrorMsg(err instanceof Error ? err.message : 'Failed to create group.')
        } finally {
            setBusy(null)
        }
    }

    async function handleCreateTeam(e: FormEvent) {
        e.preventDefault()
        if (!activeGroup) return
        setErrorMsg(null)
        setOkMsg(null)
        setBusy('team')
        try {
            const { error } = await supabase.from('teams').insert({
                season_group_id: activeGroup.id,
                name: teamName.trim(),
            })
            if (error) throw error
            setTeamName('')
            setOkMsg(`Added team to ${activeGroup.name}.`)
            onChanged()
        } catch (err) {
            setErrorMsg(err instanceof Error ? err.message : 'Failed to create team.')
        } finally {
            setBusy(null)
        }
    }

    async function handleCreatePlayerAndEnroll(e: FormEvent) {
        e.preventDefault()
        if (!activeGroup) return
        setErrorMsg(null)
        setOkMsg(null)
        setBusy('player')
        try {
            const { data: player, error: playerErr } = await supabase
                .from('players')
                .insert({
                    first_name: firstName.trim(),
                    last_name: lastName.trim() || null,
                    is_female: isFemale,
                    positions: positions.length > 0 ? positions : null,
                })
                .select('id')
                .single()

            if (playerErr) throw playerErr

            const { error: partErr } = await supabase.from('participants').insert({
                season_group_id: activeGroup.id,
                player_id: player.id,
                is_sub: isSub,
                is_active: true,
            })
            if (partErr) throw partErr

            setFirstName('')
            setLastName('')
            setIsFemale(false)
            setIsSub(false)
            setPositions([])
            setOkMsg('Player added and enrolled in this season group.')
            onChanged()
        } catch (err) {
            setErrorMsg(err instanceof Error ? err.message : 'Failed to add player.')
        } finally {
            setBusy(null)
        }
    }

    return (
        <div className="space-y-4">
            {errorMsg && (
                <p className="rounded-lg border border-red-500/40 bg-red-950/50 px-3 py-2 text-sm text-red-200">
                    {errorMsg}
                </p>
            )}
            {okMsg && (
                <p className="rounded-lg border border-emerald-500/40 bg-emerald-950/50 px-3 py-2 text-sm text-emerald-200">
                    {okMsg}
                </p>
            )}

            {/* 1. Create Season Group */}
            <form
                onSubmit={handleCreateGroup}
                className="space-y-3 rounded-xl border border-slate-800 bg-slate-950 p-4"
            >
                <h3 className="text-sm font-semibold text-white">New Season Group</h3>
                <input
                    type="text"
                    required
                    value={groupName}
                    onChange={(e) => setGroupName(e.target.value)}
                    placeholder="e.g. Winter 2026 - Tue Coed"
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white outline-none focus:border-sky-400"
                />
                <input
                    type="text"
                    value={groupDesc}
                    onChange={(e) => setGroupDesc(e.target.value)}
                    placeholder="Optional description"
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white outline-none focus:border-sky-400"
                />
                <div className="grid grid-cols-2 gap-2">
                    <label className="text-xs text-slate-400">
                        Start Date
                        <input
                            type="date"
                            required
                            value={startDate}
                            onChange={(e) => setStartDate(e.target.value)}
                            className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-sm text-white"
                        />
                    </label>
                    <label className="text-xs text-slate-400">
                        End Date
                        <input
                            type="date"
                            required
                            value={endDate}
                            onChange={(e) => setEndDate(e.target.value)}
                            className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-sm text-white"
                        />
                    </label>
                </div>
                <button
                    type="submit"
                    disabled={busy === 'group'}
                    className="rounded-lg bg-sky-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-sky-400 disabled:opacity-50"
                >
                    {busy === 'group' ? 'Creating...' : 'Create Season Group'}
                </button>
            </form>

            {/* 2. Add Team */}
            {activeGroup && (
                <form
                    onSubmit={handleCreateTeam}
                    className="space-y-3 rounded-xl border border-slate-800 bg-slate-950 p-4"
                >
                    <h3 className="text-sm font-semibold text-white">
                        Add Team to {activeGroup.name}
                    </h3>
                    <div className="flex gap-2">
                        <input
                            type="text"
                            required
                            value={teamName}
                            onChange={(e) => setTeamName(e.target.value)}
                            placeholder="e.g. Team A"
                            className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white outline-none focus:border-sky-400"
                        />
                        <button
                            type="submit"
                            disabled={busy === 'team'}
                            className="rounded-lg bg-sky-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-sky-400 disabled:opacity-50"
                        >
                            {busy === 'team' ? 'Adding...' : 'Add Team'}
                        </button>
                    </div>
                </form>
            )}

            {/* 3. Add Player & Enroll */}
            {activeGroup && (
                <form
                    onSubmit={handleCreatePlayerAndEnroll}
                    className="space-y-3 rounded-xl border border-slate-800 bg-slate-950 p-4"
                >
                    <h3 className="text-sm font-semibold text-white">
                        Add Player to {activeGroup.name}
                    </h3>
                    <div className="grid grid-cols-2 gap-2">
                        <input
                            type="text"
                            required
                            value={firstName}
                            onChange={(e) => setFirstName(e.target.value)}
                            placeholder="First name"
                            className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white outline-none focus:border-sky-400"
                        />
                        <input
                            type="text"
                            value={lastName}
                            onChange={(e) => setLastName(e.target.value)}
                            placeholder="Last name (optional)"
                            className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white outline-none focus:border-sky-400"
                        />
                    </div>

                    <div className="flex flex-wrap gap-4 text-sm text-slate-300">
                        <label className="flex items-center gap-2">
                            <input
                                type="checkbox"
                                checked={isFemale}
                                onChange={(e) => setIsFemale(e.target.checked)}
                                className="accent-sky-400"
                            />
                            Female (for 2-per-team shuffle rule)
                        </label>
                        <label className="flex items-center gap-2">
                            <input
                                type="checkbox"
                                checked={isSub}
                                onChange={(e) => setIsSub(e.target.checked)}
                                className="accent-sky-400"
                            />
                            Sub
                        </label>
                    </div>

                    <div className="flex flex-wrap gap-2">
                        {POSITION_OPTIONS.map((pos) => {
                            const selected = positions.includes(pos)
                            return (
                                <button
                                    key={pos}
                                    type="button"
                                    onClick={() => togglePosition(pos)}
                                    className={`rounded-full border px-3 py-1 text-xs ${selected
                                            ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                                            : 'border-slate-700 bg-slate-900 text-slate-400 hover:text-white'
                                        }`}
                                >
                                    {pos}
                                </button>
                            )
                        })}
                    </div>

                    <button
                        type="submit"
                        disabled={busy === 'player'}
                        className="rounded-lg bg-sky-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-sky-400 disabled:opacity-50"
                    >
                        {busy === 'player' ? 'Saving...' : 'Add & Enroll Player'}
                    </button>
                </form>
            )}
        </div>
    )
}