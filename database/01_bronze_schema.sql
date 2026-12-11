create table public.players (
    id uuid not null default gen_random_uuid (),
    created_at timestamp with time zone not null default now(),
    updated_at timestamp with time zone not null default now(),
    first_name text not null,
    last_name text,
    username text unique,
    user_id uuid unique,
    is_female boolean not null default false,
    positions text[],
    constraint players_pkey primary key (id),
    constraint players_user_id_fkey foreign KEY (user_id) references auth.users (id) on delete set null,
    constraint players_first_name_not_blank check (length(trim(first_name)) > 0)
);

create table public.season_groups (
    id uuid not null default gen_random_uuid (),
    created_at timestamp with time zone not null default now(),
    updated_at timestamp with time zone not null default now(),
    name text not null,
    description text,
    start_date date not null default current_date,
    end_date date not null default (current_date + interval '3 months')::date,
    is_active boolean not null default true,
    constraint season_groups_pkey primary key (id),
    constraint season_groups_name_not_blank check (length(trim(name)) > 0),
    constraint season_groups_date_order check (end_date >= start_date)
);

create table public.teams (
    id uuid not null default gen_random_uuid (),
    created_at timestamp with time zone not null default now(),
    updated_at timestamp with time zone not null default now(),
    season_group_id uuid not null,
    name text not null,
    description text,
    constraint teams_pkey primary key (id),
    constraint teams_season_group_id_fkey foreign key (season_group_id) references public.season_groups (id) on delete cascade,
    constraint teams_season_group_name_unique unique (season_group_id, name),
    constraint teams_name_not_blank check (length(trim(name)) > 0)
    );

    create table public.participants (
    id uuid not null default gen_random_uuid (),
    created_at timestamp with time zone not null default now(),
    updated_at timestamp with time zone not null default now(),
    season_group_id uuid not null,
    player_id uuid not null,
    is_sub boolean not null default false,
    is_active boolean not null default true,
    constraint participants_pkey primary key (id),
    constraint participants_season_group_id_fkey foreign key (season_group_id) references public.season_groups (id) on delete cascade,
    constraint participants_player_id_fkey foreign key (player_id) references public.players (id) on delete cascade,
    constraint participants_group_player_unique unique (season_group_id, player_id)
    );

    create table public.games (
    id uuid not null default gen_random_uuid (),
    created_at timestamp with time zone not null default now(),
    updated_at timestamp with time zone not null default now(),
    game_date timestamp with time zone not null default now(),
    court_num smallint,
    game_num smallint not null default 1,
    team_id uuid not null,
    season_group_id uuid not null,
    opponent text default 'Opponents',
    is_internal boolean not null default false,
    opponent_team_id uuid,
    constraint games_pkey primary key (id),
    constraint games_season_group_id_fkey foreign key (season_group_id) references public.season_groups (id) on delete cascade,
    constraint games_team_id_fkey foreign key (team_id) references public.teams (id) on delete cascade,
    constraint games_opponent_team_id_fkey foreign key (opponent_team_id) references public.teams (id) on delete set null,
    constraint games_game_num_positive check (game_num > 0),
    constraint games_different_opponent_team check (
        opponent_team_id is null
        or opponent_team_id <> team_id
    )
);

create table public.game_roster (
    id uuid not null default gen_random_uuid (),
    created_at timestamp with time zone not null default now(),
    updated_at timestamp with time zone not null default now(),
    game_id uuid not null,
    player_id uuid not null,
    position text not null,
    is_sub boolean not null default false,
    constraint game_roster_pkey primary key (id),
    constraint game_roster_game_id_fkey foreign key (game_id) references public.games (id) on delete cascade,
    constraint game_roster_player_id_fkey foreign key (player_id) references public.players (id) on delete cascade,
    constraint game_roster_game_player_unique unique (game_id, player_id),
    constraint game_roster_position_not_blank check (length(trim(position)) > 0)
);

create table public.scores (
    id uuid not null default gen_random_uuid (),
    created_at timestamp with time zone not null default now(),
    updated_at timestamp with time zone not null default now(),
    game_id uuid not null,
    set_num smallint not null default 1,
    team_points smallint not null default 0,
    opponent_points smallint not null default 0,
    is_complete boolean not null default false,
    constraint scores_pkey primary key (id),
    constraint scores_game_id_fkey foreign key (game_id) references public.games (id) on delete cascade,
    constraint scores_game_set_unique unique (game_id, set_num),
    constraint scores_set_num_positive check (set_num > 0),
    constraint scores_team_score_positive check (team_points >= 0),
    constraint scores_opponent_score_positive check (opponent_points >= 0)
);

create index idx_players_user_id on public.players (user_id)
where user_id is not null;
create index idx_teams_season_group_id on public.teams (season_group_id);
create index idx_participants_season_group_id on public.participants (season_group_id);
create index idx_participants_player_id on public.participants (player_id);
create index idx_games_season_group_id on public.games (season_group_id);
create index idx_games_team_id on public.games (team_id);
create index idx_games_opponent_team_id on public.games (opponent_team_id) where opponent_team_id is not null;
create index idx_game_roster_game_id on public.game_roster (game_id);
create index idx_game_roster_player_id on public.game_roster (player_id);
create index idx_scores_game_id on public.scores (game_id);