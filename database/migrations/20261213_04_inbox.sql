set local lock_timeout='4s';
create index always_messages_cursor on public.messages(conversation_id,created_at desc,id desc);
create index always_posts_cursor on public.rp_posts(topic_id,created_at,id);
create index always_clue_sharer on public.rp_investigation_clues(shared_by);
create index always_progress_player on public.rp_investigation_progress(player_id);
create index always_investigation_gm on public.rp_investigations(gm_id);

create function public.always_inbox(p_character uuid,p_limit int)
returns jsonb language sql stable security invoker set search_path='' as $$
 with recent as (
   select c.id,c.title,c.is_private,c.is_group,c.direct_key,c.created_by,c.created_at,
     l.created_at last_message_at,l.id last_id,left(l.content,100) preview
   from public.conversations c left join lateral (
     select m.id,m.created_at,m.content from public.messages m where m.conversation_id=c.id
     order by m.created_at desc,m.id desc limit 1
   ) l on true
   order by coalesce(l.created_at,c.created_at) desc,c.id desc
   limit greatest(1,p_limit)+1
 )
 select coalesce(jsonb_agg(to_jsonb(r)||jsonb_build_object(
   'participants',coalesce(a.people,'[]'::jsonb),
   'unread',case when a.mine then (
     select count(*) from public.messages m where m.conversation_id=r.id
     and m.created_at>coalesce(a.seen,'-infinity'::timestamptz)
     and m.sender_character_id is distinct from p_character
   ) else 0 end
 ) order by coalesce(r.last_message_at,r.created_at) desc,r.id desc),'[]'::jsonb)
 from recent r cross join lateral (
   select jsonb_agg(jsonb_build_object('character_id',p.character_id,'user_id',p.user_id)) people,
     bool_or(p.user_id=(select auth.uid()) and p.character_id=p_character) mine,
     max(p.last_read_at) filter(where p.user_id=(select auth.uid()) and p.character_id=p_character) seen
   from public.conversation_participants p where p.conversation_id=r.id
 ) a
$$;
create function public.always_seen(p_character uuid,p_message uuid)
returns void language sql volatile security invoker set search_path='' as $$
 update public.conversation_participants p set last_read_at=m.created_at
 from public.messages m where m.id=p_message and p.conversation_id=m.conversation_id
 and p.user_id=(select auth.uid()) and p.character_id=p_character
 and (p.last_read_at is null or p.last_read_at<m.created_at)
$$;
create function public.always_rp_authors(p_topics uuid[])
returns jsonb language sql stable security invoker set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('topic_id',p.topic_id,'author_user_id',p.author_user_id,
 'author_character_id',c.id,'name',c.name,'avatar_url',c.avatar_url)
 order by p.topic_id,p.author_character_id),'[]'::jsonb)
 from (select distinct topic_id,author_user_id,author_character_id from public.rp_posts where topic_id=any(p_topics)) p
 left join public.characters c on c.id=p.author_character_id
$$;
create function public.always_notification_count()
returns bigint language sql stable security invoker set search_path='' as $$
 select (select count(*) from public.v_activity_stream where created_at >
 coalesce((select last_activity_read_at from public.profiles where user_id=(select auth.uid())),'epoch'::timestamptz))
 + (select count(*) from public.rp_invitations where invited_user_id=(select auth.uid()) and status='pending')
$$;
revoke all on function public.always_inbox(uuid,integer),public.always_seen(uuid,uuid),public.always_rp_authors(uuid[]),public.always_notification_count() from public,anon;
grant execute on function public.always_inbox(uuid,integer),public.always_seen(uuid,uuid),public.always_rp_authors(uuid[]),public.always_notification_count() to authenticated;
alter publication supabase_realtime add table public.messages;
-- Drop only equivalent, valid, non-unique indexes without constraints.
do $$
declare pair record;
begin
 for pair in select * from (values
 ('idx_charrels_char','idx_rel_character_id'),
 ('idx_charrels_other','idx_rel_other_character_id'),
 ('idx_pool_images_owner','idx_pool_images_owner_id')
 ) as p(keep_idx,remove_idx) loop
   if not exists(
     select 1 from pg_index k join pg_index r on r.indrelid=k.indrelid
     where k.indexrelid=to_regclass('public.'||pair.keep_idx)
       and r.indexrelid=to_regclass('public.'||pair.remove_idx)
       and k.indisvalid and r.indisvalid and not r.indisunique and not r.indisreplident and not r.indisclustered
       and split_part(pg_get_indexdef(k.indexrelid),' ON ',2)=split_part(pg_get_indexdef(r.indexrelid),' ON ',2)
       and not exists(select from pg_constraint where conindid=r.indexrelid)
   ) then raise exception 'Unexpected index definition %',pair.remove_idx; end if;
   execute format('drop index public.%I',pair.remove_idx);
 end loop;
end $$;
