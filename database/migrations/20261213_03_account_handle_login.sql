-- Account handles only. No character reads or writes during authentication.
set local lock_timeout = '4s';
create unique index profiles_login_pseudo_unique on public.profiles (lower(btrim(pseudo)))
where nullif(btrim(pseudo),'') is not null;

-- Preserve the account handle even when email confirmation defers the first session.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare handle text := nullif(btrim(new.raw_user_meta_data->>'pseudo'),'');
begin
  if length(handle) not between 2 and 64 or position('@' in handle)>0 then handle := null; end if;
  insert into public.profiles(user_id,email,pseudo) values(new.id,new.email,handle)
    on conflict do nothing;
  if not found then
    -- A handle collision must never attach a new account to another profile.
    insert into public.profiles(user_id,email) values(new.id,new.email)
      on conflict (user_id) do nothing;
  end if;
  return new;
end $$;
revoke execute on function public.handle_new_user() from public,anon,authenticated;

create table piracy_internal.handle_login_windows (
  digest bytea primary key, began timestamptz not null, attempts integer not null
);
alter table piracy_internal.handle_login_windows enable row level security;
revoke all on piracy_internal.handle_login_windows from public,anon,authenticated;

create function public.always_login_lookup(p_handle text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  normalized text := lower(btrim(p_handle));
  attempts_used integer;
  address text;
begin
  if normalized is null or length(normalized) not between 2 and 64 or position('@' in normalized)>0 then return null; end if;
  delete from piracy_internal.handle_login_windows where began < now() - interval '1 day';
  insert into piracy_internal.handle_login_windows as w(digest,began,attempts)
    values(sha256(convert_to(normalized,'UTF8')),now(),1)
    on conflict(digest) do update set
      attempts=case when w.began <= now()-interval '15 minutes' then 1 else least(w.attempts+1,11) end,
      began=case when w.began <= now()-interval '15 minutes' then now() else w.began end
    returning attempts into attempts_used;
  if attempts_used>10 then return null; end if;
  select u.email into address from public.profiles p join auth.users u on u.id=p.user_id
    where nullif(btrim(p.pseudo),'') is not null and lower(btrim(p.pseudo))=normalized
      and not coalesce(p.is_archived,false) and u.deleted_at is null;
  return address;
end $$;
revoke all on function public.always_login_lookup(text) from public,anon,authenticated;
grant execute on function public.always_login_lookup(text) to service_role;
