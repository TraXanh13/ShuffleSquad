export type SeasonGroup = {
    id: string
    name: string
    description: string | null
    start_date: string
    end_date: string
    is_active: boolean
}

export type Team = {
    id: string
    season_group_id: string
    name: string
    description: string | null
}

export type Player = {
    id: string
    first_name: string
    last_name: string | null
    is_female: boolean
    positions: string[] | null
}

export type ParticipantRow = {
    id: string
    season_group_id: string
    player_id: string
    is_sub: boolean
    is_active: boolean
    players: Player | null
}