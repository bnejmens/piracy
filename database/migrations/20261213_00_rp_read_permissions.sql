set local lock_timeout = '4s';
alter policy rp_posts_select_public on public.rp_posts to authenticated;
alter policy rp_topics_select_public on public.rp_topics to authenticated;
alter policy rp_posts_select_public on public.rp_posts rename to rp_posts_select_authenticated;
alter policy rp_topics_select_public on public.rp_topics rename to rp_topics_select_authenticated;
revoke select on public.rp_posts, public.rp_topics from anon;
do $$
begin
  if exists (select 1 from pg_class where oid in ('public.rp_posts'::regclass,'public.rp_topics'::regclass)
    and (not relrowsecurity or has_any_column_privilege('anon',oid,'SELECT') or not has_table_privilege('authenticated',oid,'SELECT'))) then
    raise exception 'Unexpected RP read permissions';
  end if;
end $$;
