create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null unique,
  display_name text not null default '',
  created_at timestamptz not null default now()
);

create table public.collab_documents (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  title text not null default 'Untitled document',
  content text not null default '<p></p>',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.collab_document_shares (
  document_id uuid not null references public.collab_documents (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (document_id, user_id)
);

create index collab_documents_owner_id_updated_at_idx
  on public.collab_documents (owner_id, updated_at desc);
create index collab_document_shares_user_id_idx
  on public.collab_document_shares (user_id);

alter table public.profiles enable row level security;
alter table public.collab_documents enable row level security;
alter table public.collab_document_shares enable row level security;

revoke all on public.profiles, public.collab_documents, public.collab_document_shares
  from anon, authenticated;

grant select on public.profiles to authenticated;
grant select on public.collab_documents to authenticated;
grant insert (owner_id, title, content) on public.collab_documents to authenticated;
grant update (title, content, updated_at) on public.collab_documents to authenticated;
grant select on public.collab_document_shares to authenticated;

create function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, display_name)
  values (
    new.id,
    lower(new.email),
    coalesce(
      new.raw_user_meta_data ->> 'display_name',
      new.raw_user_meta_data ->> 'full_name',
      ''
    )
  )
  on conflict (id) do update
    set email = excluded.email,
        display_name = excluded.display_name;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_auth_user();

create trigger on_auth_user_updated
  after update of email, raw_user_meta_data on auth.users
  for each row execute procedure public.handle_new_auth_user();

create function public.set_document_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger set_documents_updated_at
  before update on public.collab_documents
  for each row execute procedure public.set_document_updated_at();

create function public.is_document_owner(p_document_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.collab_documents d
    where d.id = p_document_id
      and d.owner_id = (select auth.uid())
  );
$$;

create function public.can_access_document(p_document_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_document_owner(p_document_id)
    or exists (
      select 1
      from public.collab_document_shares s
      where s.document_id = p_document_id
        and s.user_id = (select auth.uid())
    );
$$;

create function public.can_edit_document(p_document_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_document_owner(p_document_id)
    or exists (
      select 1
      from public.collab_document_shares s
      where s.document_id = p_document_id
        and s.user_id = (select auth.uid())
    );
$$;

revoke all on function public.is_document_owner(uuid) from public, anon;
revoke all on function public.can_access_document(uuid) from public, anon;
revoke all on function public.can_edit_document(uuid) from public, anon;
grant execute on function public.is_document_owner(uuid) to authenticated;
grant execute on function public.can_access_document(uuid) to authenticated;
grant execute on function public.can_edit_document(uuid) to authenticated;

create policy "Users can read their own profile"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()));

create policy "Users can read documents they can access"
  on public.collab_documents for select to authenticated
  using (public.can_access_document(id));

create policy "Users create documents for themselves"
  on public.collab_documents for insert to authenticated
  with check (owner_id = (select auth.uid()));

create policy "Owners and collaborators can edit documents"
  on public.collab_documents for update to authenticated
  using (public.can_edit_document(id))
  with check (public.can_edit_document(id));

create policy "Users can read shares for accessible documents"
  on public.collab_document_shares for select to authenticated
  using (
    user_id = (select auth.uid())
    or public.is_document_owner(document_id)
  );

create function public.share_document_with_email(
  p_document_id uuid,
  p_email text
)
returns table (user_id uuid, email text, display_name text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  recipient public.profiles%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Sign in before sharing a document.';
  end if;

  if not public.is_document_owner(p_document_id) then
    raise exception 'Only the document owner can share it.';
  end if;

  select p.*
  into recipient
  from public.profiles p
  where p.email = lower(trim(p_email));

  if not found then
    raise exception 'No account exists for that email. Ask them to sign up first.';
  end if;

  if recipient.id = auth.uid() then
    raise exception 'You already own this document.';
  end if;

  insert into public.collab_document_shares (document_id, user_id)
  values (p_document_id, recipient.id)
  on conflict (document_id, user_id) do nothing;

  return query
    select recipient.id, recipient.email, recipient.display_name;
end;
$$;

create function public.list_document_shares(p_document_id uuid)
returns table (user_id uuid, email text, display_name text, created_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_document_owner(p_document_id) then
    raise exception 'Only the document owner can view its share list.';
  end if;

  return query
    select p.id, p.email, p.display_name, s.created_at
    from public.collab_document_shares s
    join public.profiles p on p.id = s.user_id
    where s.document_id = p_document_id
    order by s.created_at;
end;
$$;

revoke all on function public.share_document_with_email(uuid, text)
  from public, anon;
revoke all on function public.list_document_shares(uuid) from public, anon;
grant execute on function public.share_document_with_email(uuid, text)
  to authenticated;
grant execute on function public.list_document_shares(uuid) to authenticated;
