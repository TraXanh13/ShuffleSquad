-- 1. Enable RLS on all 7 Bronze tables
alter table public.players enable row level security;
alter table public.season_groups enable row level security;
alter table public.teams enable row level security;
alter table public.participants enable row level security;
alter table public.games enable row level security;
alter table public.game_roster enable row level security;
alter table public.scores enable row level security;

-- 2. Public read policies (anon + authenticated)
create policy "Allow public read access to players"
    on public.players for select
    to anon, authenticated
    using (true);

create policy "Allow public read access to season_groups"
    on public.season_groups for select
    to anon, authenticated
    using (true);

create policy "Allow public read access to teams"
    on public.teams for select
    to anon, authenticated
    using (true);

create policy "Allow public read access to participants"
    on public.participants for select
    to anon, authenticated
    using (true);

create policy "Allow public read access to games"
    on public.games for select
    to anon, authenticated
    using (true);

create policy "Allow public read access to game_roster"
    on public.game_roster for select
    to anon, authenticated
    using (true);

create policy "Allow public read access to scores"
    on public.scores for select
    to anon, authenticated
    using (true);

-- 3. Authenticated write policies (insert, update, delete)
create policy "Allow authenticated insert on players"
    on public.players for insert
    to authenticated
    with check (true);

create policy "Allow authenticated update on players"
    on public.players for update
    to authenticated
    using (true)
    with check (true);

create policy "Allow authenticated delete on players"
    on public.players for delete
    to authenticated
    using (true);

create policy "Allow authenticated insert on season_groups"
    on public.season_groups for insert
    to authenticated
    with check (true);

create policy "Allow authenticated update on season_groups"
    on public.season_groups for update
    to authenticated
    using (true)
    with check (true);

create policy "Allow authenticated delete on season_groups"
    on public.season_groups for delete
    to authenticated
    using (true);

create policy "Allow authenticated insert on teams"
    on public.teams for insert
    to authenticated
    with check (true);

create policy "Allow authenticated update on teams"
    on public.teams for update
    to authenticated
    using (true)
    with check (true);

create policy "Allow authenticated delete on teams"
    on public.teams for delete
    to authenticated
    using (true);

create policy "Allow authenticated insert on participants"
    on public.participants for insert
    to authenticated
    with check (true);

create policy "Allow authenticated update on participants"
    on public.participants for update
    to authenticated
    using (true)
    with check (true);

create policy "Allow authenticated delete on participants"
    on public.participants for delete
    to authenticated
    using (true);

create policy "Allow authenticated insert on games"
    on public.games for insert
    to authenticated
    with check (true);

create policy "Allow authenticated update on games"
    on public.games for update
    to authenticated
    using (true)
    with check (true);

create policy "Allow authenticated delete on games"
    on public.games for delete
    to authenticated
    using (true);

create policy "Allow authenticated insert on game_roster"
    on public.game_roster for insert
    to authenticated
    with check (true);

create policy "Allow authenticated update on game_roster"
    on public.game_roster for update
    to authenticated
    using (true)
    with check (true);

create policy "Allow authenticated delete on game_roster"
    on public.game_roster for delete
    to authenticated
    using (true);

create policy "Allow authenticated insert on scores"
    on public.scores for insert
    to authenticated
    with check (true);

create policy "Allow authenticated update on scores"
    on public.scores for update
    to authenticated
    using (true)
    with check (true);

create policy "Allow authenticated delete on scores"
    on public.scores for delete
    to authenticated
    using (true);