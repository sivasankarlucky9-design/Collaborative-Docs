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
where users.email is not null
on conflict (id) do update
  set email = excluded.email,
      display_name = excluded.display_name;
