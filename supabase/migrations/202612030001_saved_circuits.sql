-- Named, editable circuit documents. Challenge attempts remain unchanged.
create table public.saved_circuits (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  document jsonb not null,
  revision bigint not null default 1 check (revision > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint saved_circuit_document_shape check (
    jsonb_typeof(document) = 'object'
    and document ?& array['schemaVersion','id','title','nodes','connections','inputs','viewport','updatedAt']
    and document->'schemaVersion' = '1'::jsonb
    and jsonb_typeof(document->'id') = 'string'
    and jsonb_typeof(document->'title') = 'string'
    and jsonb_typeof(document->'updatedAt') = 'string'
    and document->>'id' = id::text
    and document->>'title' = name
    and jsonb_typeof(document->'inputs') = 'object'
    and jsonb_typeof(document->'viewport') = 'object'
    and case when jsonb_typeof(document->'nodes') = 'array' then jsonb_array_length(document->'nodes') <= 50 else false end
    and case when jsonb_typeof(document->'connections') = 'array' then jsonb_array_length(document->'connections') <= 100 else false end
    and octet_length(document::text) <= 262144
  )
);
create index saved_circuits_user_updated_idx on public.saved_circuits(user_id, updated_at desc);
create function public.touch_saved_circuit() returns trigger
language plpgsql set search_path = pg_catalog, public as $$
begin
  new.updated_at := now();
  new.revision := old.revision + 1;
  return new;
end;
$$;
revoke all on function public.touch_saved_circuit() from public;
create trigger saved_circuit_updated before update on public.saved_circuits
for each row execute function public.touch_saved_circuit();

alter table public.saved_circuits enable row level security;
revoke all on public.saved_circuits from anon, authenticated;
grant select, delete on public.saved_circuits to authenticated;
grant insert (id, user_id, name, document) on public.saved_circuits to authenticated;
grant update (name, document) on public.saved_circuits to authenticated;
create policy "Read own circuits" on public.saved_circuits for select to authenticated
using ((select auth.uid()) = user_id);
create policy "Create own circuits" on public.saved_circuits for insert to authenticated
with check ((select auth.uid()) = user_id);
create policy "Update own circuits" on public.saved_circuits for update to authenticated
using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Delete own circuits" on public.saved_circuits for delete to authenticated
using ((select auth.uid()) = user_id);
