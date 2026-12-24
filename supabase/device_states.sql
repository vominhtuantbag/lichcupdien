-- Chạy trên Supabase SQL Editor.
-- App dùng anon key để đọc/ghi read_ids theo device_id (UUID lưu trên thiết bị).

create table if not exists public.device_states (
  device_id text primary key,
  read_ids jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.device_states enable row level security;

drop policy if exists "device_states_select_anon" on public.device_states;
create policy "device_states_select_anon"
  on public.device_states
  for select
  to anon, authenticated
  using (true);

drop policy if exists "device_states_insert_anon" on public.device_states;
create policy "device_states_insert_anon"
  on public.device_states
  for insert
  to anon, authenticated
  with check (true);

drop policy if exists "device_states_update_anon" on public.device_states;
create policy "device_states_update_anon"
  on public.device_states
  for update
  to anon, authenticated
  using (true)
  with check (true);
