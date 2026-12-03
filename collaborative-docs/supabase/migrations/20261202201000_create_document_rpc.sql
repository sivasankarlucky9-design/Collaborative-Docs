create function public.create_collab_document(
  p_title text,
  p_content text
)
returns setof public.collab_documents
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
begin
  if current_user_id is null then
    raise exception 'Sign in before creating a document.';
  end if;

  insert into public.profiles (id, email, display_name)
  select
    users.id,
    lower(users.email),
    coalesce(
      users.raw_user_meta_data ->> 'display_name',
      users.raw_user_meta_data ->> 'full_name',
      ''
    )
  from auth.users as users
  where users.id = current_user_id
    and users.email is not null
  on conflict (id) do update
    set email = excluded.email,
        display_name = excluded.display_name;

  if not found then
    raise exception 'Could not load a profile for the signed-in account.';
  end if;

  return query
    insert into public.collab_documents (owner_id, title, content)
    values (current_user_id, p_title, p_content)
    returning *;
end;
$$;

revoke all on function public.create_collab_document(text, text)
  from public, anon;
grant execute on function public.create_collab_document(text, text)
  to authenticated;
