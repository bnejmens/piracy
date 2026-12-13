begin;
set local role anon;
select url from public.pool_images limit 0;
do $$ begin
  if has_any_column_privilege(current_user,'public.profiles','select') or has_table_privilege(current_user,'public.v_member_directory','select') or has_any_column_privilege(current_user,'public.rp_posts','select') then raise exception 'anonymous access'; end if;
end $$;
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
select * from public.v_member_directory limit 0;
select * from public.v_contacts limit 0;
select * from public.v_activity_stream limit 0;
select * from public.v_rp_topic_participants limit 0;
select id,user_id,pseudo,active_character_id,is_admin,is_archived,last_seen_at,last_activity_read_at from public.profiles limit 0;
do $$ begin
  if has_column_privilege(current_user,'public.profiles','email','select') or has_column_privilege(current_user,'public.profiles','email','update') or exists(select 1 from public.profiles where user_id <> auth.uid()) then raise exception 'private data'; end if;
  if not has_table_privilege(current_user,'public.rp_posts','select') or not has_column_privilege(current_user,'public.profiles','pseudo','update') then raise exception 'missing privileges'; end if;
end $$;
select true ok;
rollback;
