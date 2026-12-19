export type CourtPosition = {
    zone: number
    label: string
    isLibero?: boolean
}

export const BASE_COURT_POSITIONS: readonly CourtPosition[] = [
    { zone: 1, label: 'Middle 1' },
    { zone: 2, label: 'Setter' },
    { zone: 3, label: 'Power 1' },
    { zone: 4, label: 'Middle 2' },
    { zone: 5, label: 'Right Side' },
    { zone: 6, label: 'Power 2' },
]

export const LIBERO_COURT_POSITION: CourtPosition = {
    zone: 7,
    label: 'Libero',
    isLibero: true,
}

export function getCourtPositions(includeLibero = false): CourtPosition[] {
    return includeLibero
        ? [...BASE_COURT_POSITIONS, LIBERO_COURT_POSITION]
        : [...BASE_COURT_POSITIONS]
}

export type RosterCandidate = {
    participantId: string
    playerId: string
    name: string
    isFemale: boolean
    isSub: boolean
    isCheckedIn: boolean
    positions?: string[] | null
}

export type LineupSlot = {
    slotId: string
    teamId: string
    zone: number
    position: string
    isLibero: boolean
    isGhost: boolean
    isAvailable: boolean
    participantId: string | null
    playerId: string | null
    name: string
    isFemale: boolean
    isSub: boolean
}

export type BalanceOptions = {
    teamIds: string[]
    weekNumber?: number
    minFemalesPerTeam?: number
    includeLibero?: boolean
    rng?: () => number
}

export type BalanceWarning = {
    teamId: string
    message: string
}

export type BalanceResult = {
    slotsByTeam: Record<string, LineupSlot[]>
    bench: RosterCandidate[]
    warnings: BalanceWarning[]
    femaleCountsByTeam: Record<string, number>
}

function shuffleWithRng<T>(items: readonly T[], rng: () => number): T[] {
    const copy = [...items]
    for (let i = copy.length - 1; i > 0; i -= 1) {
        const j = Math.floor(rng() * (i + 1))
            ;[copy[i], copy[j]] = [copy[j], copy[i]]
    }
    return copy
}

function rotateArray<T>(items: readonly T[], offset: number): T[] {
    if (items.length === 0) return []
    const normalized = ((offset % items.length) + items.length) % items.length
    return [...items.slice(normalized), ...items.slice(0, normalized)]
}

function makeGhostSlot(
    teamId: string,
    courtPos: CourtPosition,
    index: number
): LineupSlot {
    return {
        slotId: `${teamId}-slot-${index}`,
        teamId,
        zone: courtPos.zone,
        position: courtPos.label,
        isLibero: Boolean(courtPos.isLibero),
        isGhost: true,
        isAvailable: false,
        participantId: null,
        playerId: null,
        name: 'Unnamed Sub',
        isFemale: false,
        isSub: true,
    }
}

function cloneSlotsByTeam(
    slotsByTeam: Record<string, LineupSlot[]>
): Record<string, LineupSlot[]> {
    return Object.fromEntries(
        Object.entries(slotsByTeam).map(([teamId, list]) => [
            teamId,
            list.map((slot) => ({ ...slot })),
        ])
    )
}

export function getFemaleWarnings(
    slotsByTeam: Record<string, LineupSlot[]>,
    minFemalesPerTeam = 2
): {
    femaleCountsByTeam: Record<string, number>
    warnings: BalanceWarning[]
} {
    const femaleCountsByTeam: Record<string, number> = {}
    const warnings: BalanceWarning[] = []

    for (const [teamId, slots] of Object.entries(slotsByTeam)) {
        const femaleCount = slots.filter(
            (s) => !s.isGhost && s.isAvailable && s.isFemale
        ).length
        femaleCountsByTeam[teamId] = femaleCount

        if (femaleCount < minFemalesPerTeam) {
            warnings.push({
                teamId,
                message: `Warning: only ${femaleCount}/${minFemalesPerTeam} females on this team.`,
            })
        }
    }

    return { femaleCountsByTeam, warnings }
}

export function balanceTeams(
    candidates: readonly RosterCandidate[],
    options: BalanceOptions
): BalanceResult {
    const {
        teamIds,
        weekNumber = 1,
        minFemalesPerTeam = 2,
        includeLibero = false,
        rng = Math.random,
    } = options

    if (teamIds.length === 0) {
        return {
            slotsByTeam: {},
            bench: [],
            warnings: [],
            femaleCountsByTeam: {},
        }
    }

    const courtPositions = getCourtPositions(includeLibero)
    const teamSize = courtPositions.length
    const totalCapacity = teamIds.length * teamSize

    const activePool = candidates.filter((c) => c.isCheckedIn)
    const orderedPool = [
        ...shuffleWithRng(
            activePool.filter((c) => !c.isSub),
            rng
        ),
        ...shuffleWithRng(
            activePool.filter((c) => c.isSub),
            rng
        ),
    ]

    const selected = orderedPool.slice(0, totalCapacity)
    const bench = orderedPool.slice(totalCapacity)

    // Step 1: Balance females across teams first (with weekly rotation).
    const females = shuffleWithRng(
        selected.filter((c) => c.isFemale),
        rng
    )
    const openPool = shuffleWithRng(
        selected.filter((c) => !c.isFemale),
        rng
    )

    const buckets: Record<string, RosterCandidate[]> = Object.fromEntries(
        teamIds.map((id) => [id, []])
    )
    const rotatedTeamOrder = rotateArray(teamIds, weekNumber - 1)

    let femaleCursor = 0
    for (let round = 0; round < minFemalesPerTeam; round += 1) {
        for (const teamId of rotatedTeamOrder) {
            if (femaleCursor >= females.length) break
            if (buckets[teamId].length < teamSize) {
                buckets[teamId].push(females[femaleCursor])
                femaleCursor += 1
            }
        }
    }

    const remainingPlayers = [...females.slice(femaleCursor), ...openPool]
    let playerCursor = 0
    while (playerCursor < remainingPlayers.length) {
        let placedInPass = false
        for (const teamId of rotatedTeamOrder) {
            if (playerCursor >= remainingPlayers.length) break
            if (buckets[teamId].length < teamSize) {
                buckets[teamId].push(remainingPlayers[playerCursor])
                playerCursor += 1
                placedInPass = true
            }
        }
        if (!placedInPass) break
    }

    // Step 2: Seat players into fixed court positions (1-6, optional 7-Libero).
    const slotsByTeam: Record<string, LineupSlot[]> = {}

    for (const teamId of teamIds) {
        const teamPlayers = shuffleWithRng(buckets[teamId], rng)
        const slots: LineupSlot[] = []

        for (let i = 0; i < courtPositions.length; i += 1) {
            const courtPos = courtPositions[i]
            const player = teamPlayers[i]

            if (!player) {
                slots.push(makeGhostSlot(teamId, courtPos, i))
                continue
            }

            slots.push({
                slotId: `${teamId}-slot-${i}`,
                teamId,
                zone: courtPos.zone,
                position: courtPos.label,
                isLibero: Boolean(courtPos.isLibero),
                isGhost: false,
                isAvailable: true,
                participantId: player.participantId,
                playerId: player.playerId,
                name: player.name,
                isFemale: player.isFemale,
                isSub: player.isSub,
            })
        }

        slotsByTeam[teamId] = slots
    }

    const { femaleCountsByTeam, warnings } = getFemaleWarnings(
        slotsByTeam,
        minFemalesPerTeam
    )

    return {
        slotsByTeam,
        bench,
        warnings,
        femaleCountsByTeam,
    }
}

/**
 * Swaps occupants between two slots (same team or cross-team) while keeping
 * each slot's court zone, position label, and libero flag anchored in place.
 */
export function swapLineupSlots(
    slotsByTeam: Record<string, LineupSlot[]>,
    slotAId: string,
    slotBId: string
): Record<string, LineupSlot[]> {
    if (slotAId === slotBId) return slotsByTeam

    const next = cloneSlotsByTeam(slotsByTeam)

    let locA: { teamId: string; index: number } | null = null
    let locB: { teamId: string; index: number } | null = null

    for (const [teamId, list] of Object.entries(next)) {
        const idxA = list.findIndex((s) => s.slotId === slotAId)
        const idxB = list.findIndex((s) => s.slotId === slotBId)
        if (idxA !== -1) locA = { teamId, index: idxA }
        if (idxB !== -1) locB = { teamId, index: idxB }
    }

    if (!locA || !locB) return slotsByTeam

    const a = next[locA.teamId][locA.index]
    const b = next[locB.teamId][locB.index]

    next[locA.teamId][locA.index] = {
        ...a,
        isGhost: b.isGhost,
        isAvailable: b.isAvailable,
        participantId: b.participantId,
        playerId: b.playerId,
        name: b.name,
        isFemale: b.isFemale,
        isSub: b.isSub,
    }

    next[locB.teamId][locB.index] = {
        ...b,
        isGhost: a.isGhost,
        isAvailable: a.isAvailable,
        participantId: a.participantId,
        playerId: a.playerId,
        name: a.name,
        isFemale: a.isFemale,
        isSub: a.isSub,
    }

    return next
}

/**
 * Toggles a player's participation off into an "Unnamed Sub" placeholder,
 * or restores a ghost slot back to "Unnamed Sub" ready for replacement.
 */
export function setSlotAttendance(
    slotsByTeam: Record<string, LineupSlot[]>,
    slotId: string,
    isAvailable: boolean
): Record<string, LineupSlot[]> {
    const next = cloneSlotsByTeam(slotsByTeam)

    for (const list of Object.values(next)) {
        const slot = list.find((s) => s.slotId === slotId)
        if (!slot) continue

        if (!isAvailable) {
            slot.isGhost = true
            slot.isAvailable = false
            slot.participantId = null
            slot.playerId = null
            slot.name = 'Unnamed Sub'
            slot.isFemale = false
            slot.isSub = true
        } else {
            slot.isAvailable = true
            if (!slot.participantId) {
                slot.isGhost = true
                slot.name = 'Unnamed Sub'
            }
        }
        break
    }

    return next
}

/**
 * Replaces a slot's occupant (e.g., filling an "Unnamed Sub" with a chosen sub
 * or bench player) while leaving the court position untouched.
 */
export function assignReplacementToSlot(
    slotsByTeam: Record<string, LineupSlot[]>,
    slotId: string,
    replacement: RosterCandidate
): Record<string, LineupSlot[]> {
    const next = cloneSlotsByTeam(slotsByTeam)

    for (const list of Object.values(next)) {
        const slot = list.find((s) => s.slotId === slotId)
        if (!slot) continue

        slot.isGhost = false
        slot.isAvailable = true
        slot.participantId = replacement.participantId
        slot.playerId = replacement.playerId
        slot.name = replacement.name
        slot.isFemale = replacement.isFemale
        slot.isSub = replacement.isSub
        break
    }

    return next
}

export function formatLineupForChat(
    weekLabel: string,
    teamLabelsById: Record<string, string>,
    slotsByTeam: Record<string, LineupSlot[]>
): string {
    const sections = Object.entries(slotsByTeam).map(([teamId, slots]) => {
        const label = teamLabelsById[teamId] ?? teamId
        const lines = slots.map((s) => {
            const tags = [
                s.isGhost ? 'Unnamed Sub' : null,
                !s.isGhost && s.isSub ? 'Sub' : null,
                !s.isGhost && s.isFemale ? 'F' : null,
            ]
                .filter(Boolean)
                .join('/')
            const suffix = tags ? ` (${tags})` : ''
            return `  ${s.zone}. ${s.position}: ${s.name}${suffix}`
        })
        return `${label}:\n${lines.join('\n')}`
    })

    return `${weekLabel} Lineups\n${sections.join('\n\n')}`
}