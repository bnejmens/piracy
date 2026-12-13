begin;
do $$
begin
  if has_function_privilege('anon','public.always_login_lookup(text)','execute')
    or has_function_privilege('authenticated','public.always_login_lookup(text)','execute')
    or not has_function_privilege('service_role','public.always_login_lookup(text)','execute') then
    raise exception 'Unexpected lookup permissions';
  end if;
end $$;
set local role service_role;
do $$
declare h text := 'test-'||gen_random_uuid()::text;
begin
  for i in 1..12 loop
    if public.always_login_lookup(h) is not null then raise exception 'unexpected match'; end if;
  end loop;
end $$;
reset role;
select exists(select from piracy_internal.handle_login_windows where attempts=11) as limiter_ok;
rollback;
