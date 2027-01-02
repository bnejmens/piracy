alter table public.rp_topics add column is_public boolean not null default false;
create function public.create_rp_with_visibility(p_title text,p_location_id uuid,p_character_ids uuid[],p_playlist_id uuid,p_public boolean)
returns uuid language plpgsql security invoker set search_path='' as $$
declare tid uuid;
begin
 tid:=public.create_rp_with_soundtrack(p_title,p_location_id,p_character_ids,p_playlist_id);
 if p_public then
   update public.rp_topics set is_public=true where id=tid and not is_archived;
   if not found then raise insufficient_privilege; end if;
 end if;
 return tid;
end $$;
revoke all on function public.create_rp_with_visibility(text,uuid,uuid[],uuid,boolean) from public,anon;
grant execute on function public.create_rp_with_visibility(text,uuid,uuid[],uuid,boolean) to authenticated;
-- Server-only projections. No grants on member tables. Rotate digest with ALWAYS_PUBLIC_READER.
create or replace function public.always_public_reader(p_key text,p_view text,p_id uuid default null,p_number bigint default null,p_page integer default 1)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare tid uuid := p_id; pg int := greatest(1,p_page); result jsonb;
begin
 if encode(sha256(convert_to(p_key,'UTF8')),'hex') is distinct from '64199554f7c308a1f350a908c3cb4ee54146e2e98613c431b958026f68c7c9f1' then
   raise insufficient_privilege;
 end if;
 if p_view='directory' then
 select jsonb_build_object(
 'zones',(select jsonb_agg(z order by display_order) from (select id,name,slug,description,image_url,display_order from public.rp_zones where is_active) z),
 'locations',(select jsonb_agg(l order by display_order) from (select l.id,l.zone_id,l.name,l.slug,l.description,l.image_url,l.display_order from public.rp_locations l join public.rp_zones z on z.id=l.zone_id where l.is_active and z.is_active) l),
 'topics',(select jsonb_agg(t order by created_at desc) from (select id,title,location_id,created_at,is_archived from public.rp_topics where is_public and not is_archived) t),
 'people',(select jsonb_agg(a) from (select distinct p.topic_id,c.id,c.name,c.avatar_url from public.rp_posts p join public.characters c on c.id=p.author_character_id where not c.is_archived and exists(select from public.rp_topics t where t.id=p.topic_id and t.is_public and not t.is_archived)) a)
 ) into result;
 elsif p_view='scene' then
 if p_number is not null then
   select p.topic_id, 1+(select count(*) from public.rp_posts prev where prev.topic_id=p.topic_id and (prev.created_at,prev.id)<(p.created_at,p.id))/20
   into tid,pg from public.rp_posts p where p.post_number=p_number and exists(select from public.rp_topics t where t.id=p.topic_id and t.is_public and not t.is_archived);
 end if;
 select jsonb_build_object('id',t.id,'title',t.title,'location_id',t.location_id,'place',l.name,'background',l.image_url,
 'playlist',pl.id,'is_archived',t.is_archived,'page',pg,'total',(select count(*) from public.rp_posts where topic_id=t.id),
 'posts',(select jsonb_agg(a order by a.created_at,a.id) from
 (select p.id,p.created_at,p.post_number,p.content_html,c.id as character_id,c.name,c.avatar_url from public.rp_posts p left join public.characters c on c.id=p.author_character_id and not c.is_archived where p.topic_id=t.id order by p.created_at,p.id limit 20 offset (pg::bigint-1)*20) a))
 into result from public.rp_topics t left join public.rp_locations l on l.id=t.location_id left join public.off_playlists pl on pl.id=t.soundtrack_playlist_id and pl.is_public where t.id=tid and t.is_public and not t.is_archived;
 elsif p_view='members' then
 select jsonb_agg(a order by a.created_at desc) into result from (
 select c.id,c.name,c.avatar_url,c.created_at,c.age,c.occupation,c.bio,c.traits,c.orientation,c.companion_name,c.companion_avatar_url,c.companion_description,c.wand_composition,c.wand_size,c.wand_image_url,c.rp_search,
 (select jsonb_agg(jsonb_build_object('id',t.id,'title',t.title) order by t.created_at desc) from public.rp_topics t where t.is_public and not t.is_archived and exists(select from public.rp_posts p where p.topic_id=t.id and p.author_character_id=c.id)) scenes,
 (select jsonb_agg(jsonb_build_object('id',r.id,'type',r.type,'other',jsonb_build_object('id',o.id,'name',o.name,'avatar_url',o.avatar_url))) from public.character_relationships r join public.characters o on o.id=r.other_character_id and not o.is_archived where r.character_id=c.id) character_relationships
 from public.characters c where not c.is_archived) a;
 elsif p_view='music' then
 select jsonb_agg(a order by a.created_at desc) into result from (
 select p.id,p.title,p.description,p.is_public,p.cover_url,p.created_at,c.id character_id,c.name,c.avatar_url,
 (select jsonb_agg(jsonb_build_object('id',t.id,'title',t.title,'video_id',t.video_id,'created_at',t.created_at) order by t.created_at) from public.off_tracks t where t.playlist_id=p.id) tracks
 from public.off_playlists p left join public.characters c on c.id=p.character_id and not c.is_archived where p.is_public) a;
 elsif p_view='media' then
 select jsonb_build_object('avatar_url',c.avatar_url,'wand_image_url',c.wand_image_url,'companion_avatar_url',c.companion_avatar_url) into result from public.characters c where c.id=p_id and not c.is_archived;
 end if;
 return result;
end $$;
revoke all on function public.always_public_reader(text,text,uuid,bigint,integer) from public,authenticated;
grant execute on function public.always_public_reader(text,text,uuid,bigint,integer) to anon;