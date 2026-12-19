import { useState, type FormEvent } from 'react'
import { supabase } from '../../lib/supabase'
import type { ParticipantRow } from './types'

const POSITION_OPTIONS = ['Setter', 'Outside', 'Middle', 'Opposite', 'Libero']

type EditParticipantProps = {
    participant: ParticipantRow
    onClose: () => void
    onSaved: () => void
}

export function EditParticipantCard({
    participant,
    onClose,
    onSaved,
}: EditParticipantProps) {
    const player = participant.players

    const [firstName, setFirstName] = useState(player?.first_name ?? '')
    const [lastName, setLastName] = useState(player?.last_name ?? '')
    const [isFemale, setIsFemale] = useState(Boolean(player?.is_female))
    const [isSub, setIsSub] = useState(participant.is_sub)
    const [isActive, setIsActive] = useState(participant.is_active)
    const [positions, setPositions] = useState<string[]>(player?.positions ?? [])
    const [saving, setSaving] = useState(false)
    const [errorMsg, setErrorMsg] = useState<string | null>(null)

    function togglePosition(pos: string) {
        setPositions((prev) =>
            prev.includes(pos) ? prev.filter((p) => p !== pos) : [...prev, pos]
        )
    }

    async function handleSubmit(e: FormEvent) {
        e.preventDefault()
        if (!player) return

        setErrorMsg(null)
        setSaving(true)

        try {
            const { error: playerErr } = await supabase
                .from('players')
                .update({
                    first_name: firstName.trim(),
                    last_name: lastName.trim() || null,
                    is_female: isFemale,
                    positions: positions.length > 0 ? positions : null,
                })
                .eq('id', player.id)

            if (playerErr) throw playerErr

            const { error: partErr } = await supabase
                .from('participants')
                .update({
                    is_sub: isSub,
                    is_active: isActive,
                })
                .eq('id', participant.id)

            if (partErr) throw partErr

            onSaved()
            onClose()
        } catch (err) {
            setErrorMsg(err instanceof Error ? err.message : 'Failed to update player.')
        } finally {
            setSaving(false)
        }
    }

    return (
        <form
            onSubmit={handleSubmit}
            className="mt-2 space-y-3 rounded-xl border border-sky-500/40 bg-slate-900 p-3.5 text-sm"
        >
            <div className="flex items-center justify-between">
                <span className="font-semibold text-white">Edit Player</span>
                <button
                    type="button"
                    onClick={onClose}
                    className="text-xs text-slate-400 hover:text-white"
                >
                    Cancel
                </button>
            </div>

            {errorMsg && (
                <p className="rounded-lg border border-red-500/40 bg-red-950/50 px-2.5 py-1.5 text-xs text-red-200">
                    {errorMsg}
                </p>
            )}

            <div className="grid grid-cols-2 gap-2">
                <input
                    type="text"
                    required
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder="First name"
                    className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-white"
                />
                <input
                    type="text"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    placeholder="Last name"
                    className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-white"
                />
            </div>

            <div className="flex flex-wrap gap-4 text-xs text-slate-300">
                <label className="flex items-center gap-1.5">
                    <input
                        type="checkbox"
                        checked={isFemale}
                        onChange={(e) => setIsFemale(e.target.checked)}
                        className="accent-sky-400"
                    />
                    Female (2♀ rule)
                </label>
                <label className="flex items-center gap-1.5">
                    <input
                        type="checkbox"
                        checked={isSub}
                        onChange={(e) => setIsSub(e.target.checked)}
                        className="accent-sky-400"
                    />
                    Sub
                </label>
                <label className="flex items-center gap-1.5">
                    <input
                        type="checkbox"
                        checked={isActive}
                        onChange={(e) => setIsActive(e.target.checked)}
                        className="accent-sky-400"
                    />
                    Active in season
                </label>
            </div>

            <div className="flex flex-wrap gap-1.5">
                {POSITION_OPTIONS.map((pos) => {
                    const selected = positions.includes(pos)
                    return (
                        <button
                            key={pos}
                            type="button"
                            onClick={() => togglePosition(pos)}
                            className={`rounded-full border px-2.5 py-0.5 text-xs ${selected
                                ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                                : 'border-slate-700 bg-slate-950 text-slate-400 hover:text-white'
                                }`}
                        >
                            {pos}
                        </button>
                    )
                })}
            </div>

            <div className="flex justify-end gap-2">
                <button
                    type="button"
                    onClick={onClose}
                    className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-800"
                >
                    Cancel
                </button>
                <button
                    type="submit"
                    disabled={saving}
                    className="rounded-lg bg-sky-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 hover:bg-sky-400 disabled:opacity-50"
                >
                    {saving ? 'Saving...' : 'Save Changes'}
                </button>
            </div>
        </form>
    )
}