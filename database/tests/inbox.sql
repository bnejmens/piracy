begin;
do $$
begin
 if exists(select from pg_proc where pronamespace='public'::regnamespace and proname in ('always_inbox','always_seen','always_rp_authors','always_notification_count') and (prosecdef or has_function_privilege('anon',oid,'execute'))) then raise exception 'Unexpected execution permissions'; end if;
 if not exists(select from pg_class where oid='public.messages'::regclass and relrowsecurity) then raise exception 'RLS missing'; end if;
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
select public.always_seen(null,null);
select jsonb_typeof(public.always_inbox(null,50)) as inbox, jsonb_typeof(public.always_rp_authors('{}')) as authors, public.always_notification_count() is not null as counts;
reset role;
do $$
declare fixture record; items jsonb;
begin
 for fixture in select user_id,id from public.characters where not is_archived limit 20 loop
   perform set_config('request.jwt.claim.sub',fixture.user_id::text,true);
   set local role authenticated;
   items := public.always_inbox(fixture.id,50);
   if exists(select from jsonb_array_elements(items) j where
     not exists(select from public.conversations c where c.id=(j->>'id')::uuid)
     or (j->>'last_id')::uuid is distinct from (select id from public.messages m where m.conversation_id=(j->>'id')::uuid order by m.created_at desc,m.id desc limit 1)
   ) then raise exception 'Unexpected conversation or latest message'; end if;
   if jsonb_array_length(items)<>least(51,(select count(*) from public.conversations)) then raise exception 'Conversation count mismatch'; end if;
   perform public.always_rp_authors(array(select id from public.rp_topics limit 200));
   perform public.always_notification_count();
   reset role;
 end loop;
end $$;
select true as rls_checks_passed;
rollback;
