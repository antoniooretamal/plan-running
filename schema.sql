-- Una sola tabla tipo "documentos": app/config, weeks/wNN, races/<id>
create table if not exists public.docs (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  path text not null,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, path)
);
alter table public.docs enable row level security;
create policy "cada uno ve lo suyo" on public.docs for select using (auth.uid() = user_id);
create policy "cada uno crea lo suyo" on public.docs for insert with check (auth.uid() = user_id);
create policy "cada uno edita lo suyo" on public.docs for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "cada uno borra lo suyo" on public.docs for delete using (auth.uid() = user_id);
