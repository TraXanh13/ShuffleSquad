import { useEffect, useMemo, useState } from 'react'
import type { ParticipantRow, Team } from '../setup/types'
import {
    assignReplacementToSlot,
    balanceTeams,
    formatLineupForChat,
    getCourtPositions,
    getFemaleWarnings,
    setSlotAttendance,
    swapLineupSlots,
    type LineupSlot,
    type RosterCandidate,
} from './balancer'

type ShufflePanelProps = {
    groupName: string
    teams: Team[]
    participants: ParticipantRow[]
    canEdit: boolean
}

function formatPlayerName(row: ParticipantRow): string {
    const p = row.players
    if (!p) return 'Unknown Player'
    return p.last_name ? `${p.first_name} ${p.last_name}` : p.first_name
}

export function ShufflePanel({
    groupName,
    teams,
    participants,
    canEdit,
}: ShufflePanelProps) {
    const [weekNumber, setWeekNumber] = useState(1)
    const [checkedInIds, setCheckedInIds] = useState<Record<string, boolean>>({})
    const [slotsByTeam, setSlotsByTeam] = useState<Record<string, LineupSlot[]>>({})
    const [selectedSlotId, setSelectedSlotId] = useState<string | null>(null)
    const [replacingSlotId, setReplacingSlotId] = useState<string | null>(null)
    const [copied, setCopied] = useState(false)

    // Default all enrolled participants to checked-in when the roster loads.
    useEffect(() => {
        setCheckedInIds((prev) => {
            const next: Record<string, boolean> = {}
            for (const row of participants) {
                next[row.id] = prev[row.id] ?? row.is_active
            }
            return next
        })
    }, [participants])

    const candidates: RosterCandidate[] = useMemo(
        () =>
            participants
                .filter((row) => row.players)
                .map((row) => ({
                    participantId: row.id,
                    playerId: row.player_id,
                    name: formatPlayerName(row),
                    isFemale: Boolean(row.players?.is_female),
                    isSub: row.is_sub,
                    isCheckedIn: checkedInIds[row.id] ?? row.is_active,
                    positions: row.players?.positions,
                })),
        [participants, checkedInIds]
    )

    const regulars = candidates.filter((c) => !c.isSub)
    const subs = candidates.filter((c) => c.isSub)

    const teamIds = useMemo(() => teams.map((t) => t.id), [teams])
    const teamLabelsById = useMemo(
        () => Object.fromEntries(teams.map((t) => [t.id, t.name])),
        [teams]
    )

    function runShuffle(nextWeek = weekNumber) {
        if (teamIds.length === 0) return
        const result = balanceTeams(candidates, {
            teamIds,
            weekNumber: nextWeek,
            minFemalesPerTeam: 2,
            includeLibero: false,
        })
        setSlotsByTeam(result.slotsByTeam)
        setSelectedSlotId(null)
        setReplacingSlotId(null)
    }

    // Generate an initial lineup once teams and participants are available.
    useEffect(() => {
        if (teamIds.length === 0 || candidates.length === 0) return
        if (Object.keys(slotsByTeam).length > 0) return
        runShuffle(weekNumber)
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [teamIds.join(','), candidates.length])

    const { femaleCountsByTeam, warnings } = useMemo(
        () => getFemaleWarnings(slotsByTeam, 2),
        [slotsByTeam]
    )

    const assignedParticipantIds = useMemo(() => {
        const ids = new Set<string>()
        for (const list of Object.values(slotsByTeam)) {
            for (const slot of list) {
                if (!slot.isGhost && slot.participantId) ids.add(slot.participantId)
            }
        }
        return ids
    }, [slotsByTeam])

    const availableReplacements = useMemo(
        () => candidates.filter((c) => !assignedParticipantIds.has(c.participantId)),
        [candidates, assignedParticipantIds]
    )

    function toggleParticipant(participantId: string) {
        if (!canEdit) return
        const currentlyChecked = checkedInIds[participantId] ?? true
        const nextChecked = !currentlyChecked

        setCheckedInIds((prev) => ({ ...prev, [participantId]: nextChecked }))

        // If toggled off, immediately turn their lineup slot into an Unnamed Sub.
        if (!nextChecked) {
            setSlotsByTeam((prev) => {
                const next: Record<string, LineupSlot[]> = {}
                for (const [teamId, list] of Object.entries(prev)) {
                    next[teamId] = list.map((slot) => {
                        if (slot.participantId !== participantId) return slot
                        const courtPos = getCourtPositions(false)[slot.zone - 1]
                        return {
                            ...slot,
                            isGhost: true,
                            isAvailable: false,
                            participantId: null,
                            playerId: null,
                            name: 'Unnamed Sub',
                            position: courtPos?.label ?? slot.position,
                            isFemale: false,
                            isSub: true,
                        }
                    })
                }
                return next
            })
        }
    }

    function handleSlotTap(slot: LineupSlot) {
        if (!canEdit) return
        if (!selectedSlotId) {
            setSelectedSlotId(slot.slotId)
            return
        }
        if (selectedSlotId === slot.slotId) {
            setSelectedSlotId(null)
            return
        }
        setSlotsByTeam((prev) => swapLineupSlots(prev, selectedSlotId, slot.slotId))
        setSelectedSlotId(null)
    }

    function handleToggleSlotOut(slot: LineupSlot) {
        if (!canEdit) return
        if (slot.isGhost && slot.participantId === null) {
            setReplacingSlotId((cur) => (cur === slot.slotId ? null : slot.slotId))
            return
        }
        if (slot.participantId) {
            setCheckedInIds((prev) => ({ ...prev, [slot.participantId!]: false }))
        }
        setSlotsByTeam((prev) => setSlotAttendance(prev, slot.slotId, false))
        if (selectedSlotId === slot.slotId) setSelectedSlotId(null)
    }

    function handlePickReplacement(slotId: string, candidate: RosterCandidate) {
        setCheckedInIds((prev) => ({ ...prev, [candidate.participantId]: true }))
        setSlotsByTeam((prev) => assignReplacementToSlot(prev, slotId, candidate))
        setReplacingSlotId(null)
    }

    async function handleCopyLineup() {
        const text = formatLineupForChat(
            `${groupName} • Week ${weekNumber}`,
            teamLabelsById,
            slotsByTeam
        )
        await navigator.clipboard.writeText(text)
        setCopied(true)
        window.setTimeout(() => setCopied(false), 1800)
    }

    if (teams.length < 2) {
        return (
            <section className="rounded-2xl border border-slate-800 bg-slate-950 p-4 text-sm text-slate-400">
                Add at least 2 teams in <strong className="text-white">+ Setup</strong> to
                run the weekly shuffle.
            </section>
        )
    }

    return (
        <section className="space-y-4">
            {/* Header + Week Controls */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-950 p-4">
                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        onClick={() => {
                            const next = Math.max(1, weekNumber - 1)
                            setWeekNumber(next)
                            if (canEdit) runShuffle(next)
                        }}
                        className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-sm hover:bg-slate-800"
                    >
                        &lt;
                    </button>
                    <div>
                        <h2 className="text-sm font-semibold text-white">
                            Week {weekNumber} Lineups
                        </h2>
                        <p className="text-xs text-slate-400">
                            {selectedSlotId
                                ? 'Tap another slot to swap occupants (court positions stay fixed)'
                                : canEdit
                                    ? 'Tap any two slots to swap across teams'
                                    : 'Read-only view'}
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={() => {
                            const next = weekNumber + 1
                            setWeekNumber(next)
                            if (canEdit) runShuffle(next)
                        }}
                        className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-sm hover:bg-slate-800"
                    >
                        &gt;
                    </button>
                </div>

                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        onClick={() => void handleCopyLineup()}
                        className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800"
                    >
                        {copied ? 'Copied!' : 'Copy Lineup'}
                    </button>
                    {canEdit && (
                        <button
                            type="button"
                            onClick={() => runShuffle(weekNumber)}
                            className="rounded-lg bg-amber-400 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300"
                        >
                            Shuffle Teams
                        </button>
                    )}
                </div>
            </div>

            {/* 2-Female Minimum Warnings */}
            {warnings.length > 0 && (
                <div className="space-y-1.5">
                    {warnings.map((w) => (
                        <p
                            key={w.teamId}
                            className="rounded-xl border border-amber-500/40 bg-amber-950/40 px-4 py-2.5 text-xs font-medium text-amber-200"
                        >
                            {teamLabelsById[w.teamId] ?? 'Team'}: {w.message}
                        </p>
                    ))}
                </div>
            )}

            {/* Stacked Team Lineup Cards (Wireframe A) */}
            <div className="space-y-4">
                {teams.map((team) => {
                    const slots = slotsByTeam[team.id] ?? []
                    const femaleCount = femaleCountsByTeam[team.id] ?? 0
                    const meetsFemaleRule = femaleCount >= 2

                    return (
                        <div
                            key={team.id}
                            className="rounded-2xl border border-slate-800 bg-slate-950 p-4"
                        >
                            <div className="mb-3 flex items-center justify-between">
                                <h3 className="text-base font-bold text-white">{team.name}</h3>
                                <span
                                    className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${meetsFemaleRule
                                            ? 'bg-emerald-500/15 text-emerald-300'
                                            : 'bg-amber-500/20 text-amber-300'
                                        }`}
                                >
                                    2♀ Min: {femaleCount}/2
                                </span>
                            </div>

                            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                                {slots.map((slot) => {
                                    const isSelected = selectedSlotId === slot.slotId
                                    const isReplacing = replacingSlotId === slot.slotId

                                    return (
                                        <div
                                            key={slot.slotId}
                                            className={`rounded-xl border p-2.5 transition ${isSelected
                                                    ? 'border-sky-400 bg-sky-500/15 ring-1 ring-sky-400'
                                                    : slot.isGhost
                                                        ? 'border-dashed border-amber-500/40 bg-slate-900/60'
                                                        : 'border-slate-800 bg-slate-900'
                                                }`}
                                        >
                                            <div className="flex items-center justify-between gap-2">
                                                <button
                                                    type="button"
                                                    onClick={() => handleSlotTap(slot)}
                                                    className="min-w-0 flex-1 text-left"
                                                >
                                                    <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                                                        {slot.zone} · {slot.position}
                                                    </div>
                                                    <div className="mt-0.5 flex items-center gap-1.5 truncate text-sm font-medium text-white">
                                                        <span
                                                            className={
                                                                slot.isGhost ? 'italic text-amber-300' : ''
                                                            }
                                                        >
                                                            {slot.name}
                                                        </span>
                                                        {!slot.isGhost && slot.isFemale && (
                                                            <span className="rounded bg-pink-500/15 px-1.5 py-0.2 text-[10px] text-pink-300">
                                                                F
                                                            </span>
                                                        )}
                                                        {!slot.isGhost && slot.isSub && (
                                                            <span className="rounded bg-amber-500/15 px-1.5 py-0.2 text-[10px] text-amber-300">
                                                                Sub
                                                            </span>
                                                        )}
                                                    </div>
                                                </button>

                                                {canEdit && (
                                                    <button
                                                        type="button"
                                                        onClick={() => handleToggleSlotOut(slot)}
                                                        className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-300 hover:border-slate-500 hover:text-white"
                                                    >
                                                        {slot.isGhost ? 'Pick Sub' : 'Out'}
                                                    </button>
                                                )}
                                            </div>

                                            {isReplacing && (
                                                <div className="mt-2.5 space-y-1.5 border-t border-slate-800 pt-2">
                                                    <div className="flex items-center justify-between text-[11px] text-slate-400">
                                                        <span>Replace Unnamed Sub</span>
                                                        <button
                                                            type="button"
                                                            onClick={() => setReplacingSlotId(null)}
                                                            className="text-sky-400 hover:underline"
                                                        >
                                                            Close
                                                        </button>
                                                    </div>
                                                    {availableReplacements.length === 0 ? (
                                                        <p className="text-xs text-slate-500">
                                                            No unassigned players or subs available.
                                                        </p>
                                                    ) : (
                                                        <div className="flex flex-wrap gap-1.5">
                                                            {availableReplacements.map((cand) => (
                                                                <button
                                                                    key={cand.participantId}
                                                                    type="button"
                                                                    onClick={() =>
                                                                        handlePickReplacement(slot.slotId, cand)
                                                                    }
                                                                    className="rounded-md border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-white hover:border-sky-400"
                                                                >
                                                                    {cand.name}
                                                                    {cand.isSub ? ' (Sub)' : ''}
                                                                </button>
                                                            ))}
                                                        </div>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    )
                                })}
                            </div>
                        </div>
                    )
                })}
            </div>

            {/* Full Roster Split: Regulars & Subs (44px+ touch targets) */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <RosterToggleCard
                    title={`Regulars (${regulars.length})`}
                    items={regulars}
                    canEdit={canEdit}
                    onToggle={toggleParticipant}
                />
                <RosterToggleCard
                    title={`Subs (${subs.length})`}
                    items={subs}
                    canEdit={canEdit}
                    onToggle={toggleParticipant}
                />
            </div>
        </section>
    )
}

function RosterToggleCard({
    title,
    items,
    canEdit,
    onToggle,
}: {
    title: string
    items: RosterCandidate[]
    canEdit: boolean
    onToggle: (participantId: string) => void
}) {
    return (
        <div className="rounded-2xl border border-slate-800 bg-slate-950 p-4">
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
                {title}
            </h3>
            {items.length === 0 ? (
                <p className="text-sm text-slate-500">None in this group.</p>
            ) : (
                <ul className="divide-y divide-slate-800/80">
                    {items.map((person) => (
                        <li
                            key={person.participantId}
                            className="flex min-h-[44px] items-center justify-between gap-3 py-1.5"
                        >
                            <div className="flex items-center gap-2 text-sm">
                                <span className="font-medium text-white">{person.name}</span>
                                {person.isFemale && (
                                    <span className="rounded bg-pink-500/15 px-1.5 py-0.5 text-[10px] text-pink-300">
                                        F
                                    </span>
                                )}
                            </div>

                            <button
                                type="button"
                                role="switch"
                                aria-checked={person.isCheckedIn}
                                disabled={!canEdit}
                                onClick={() => onToggle(person.participantId)}
                                className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition disabled:opacity-50 ${person.isCheckedIn ? 'bg-sky-500' : 'bg-slate-700'
                                    }`}
                            >
                                <span
                                    className={`inline-block h-5 w-5 transform rounded-full bg-slate-950 transition ${person.isCheckedIn ? 'translate-x-6' : 'translate-x-1'
                                        }`}
                                />
                            </button>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    )
}