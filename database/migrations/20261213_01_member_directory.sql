-- Install the restricted member directory before switching clients.
set local lock_timeout = '4s';
create or replace function piracy_internal.member_directory()
returns table(user_id uuid, pseudo text, avatar_url text, last_seen_at timestamptz)
language sql stable security definer set search_path = ''
as $$
  select p.user_id, nullif(btrim(p.pseudo), ''), p.avatar_url, p.last_seen_at
  from public.profiles p
  where (select auth.uid()) is not null and not coalesce(p.is_archived,false)
$$;
revoke all on function piracy_internal.member_directory() from public, anon;
grant execute on function piracy_internal.member_directory() to authenticated;
create or replace view public.v_member_directory with (security_invoker=true) as
select user_id,pseudo,avatar_url,last_seen_at from piracy_internal.member_directory();
revoke all on public.v_member_directory from public,anon,authenticated;
grant select on public.v_member_directory to authenticated;
create or replace view public.v_contacts with (security_invoker=true) as
 SELECT c.id,
    c.name,
    c.avatar_url,
    c.user_id,
    true AS is_character
   FROM characters c
UNION ALL
 SELECT p.user_id AS id,
    COALESCE(NULLIF(TRIM(BOTH FROM p.pseudo), ''::text), 'Un membre'::text) AS name,
    p.avatar_url,
    p.user_id,
    false AS is_character
   FROM public.v_member_directory p;
create or replace view public.v_rp_topic_participants with (security_invoker=true) as
 SELECT p.topic_id,
    c.user_id,
    c.id AS character_id,
    c.name AS display_name,
    c.avatar_url,
    true AS is_character
   FROM (rp_posts p
     JOIN characters c ON ((c.id = p.author_character_id)))
UNION
 SELECT p.topic_id,
    prof.user_id,
    NULL::uuid AS character_id,
    COALESCE(NULLIF(TRIM(BOTH FROM prof.pseudo), ''::text), 'Un membre'::text) AS display_name,
    prof.avatar_url,
    false AS is_character
   FROM (rp_posts p
     JOIN public.v_member_directory prof ON ((prof.user_id = p.author_user_id)));
create or replace view public.v_activity_stream with (security_invoker=true) as
 SELECT 'rp_post'::text AS type,
    (p.id)::text AS item_id,
    p.created_at,
    COALESCE(NULLIF(ch.name, ''::text), NULLIF(prof.pseudo, ''::text), 'Un personnage'::text) AS actor_name,
    COALESCE(t.title, 'Scène RP'::text) AS context_title,
    ('/rp/scene?topic='::text || (p.topic_id)::text) AS href
   FROM (((rp_posts p
     JOIN rp_topics t ON ((t.id = p.topic_id)))
     LEFT JOIN characters ch ON ((ch.id = p.author_character_id)))
     LEFT JOIN public.v_member_directory prof ON ((prof.user_id = p.author_user_id)))
UNION ALL
 SELECT 'message'::text AS type,
    (m.id)::text AS item_id,
    m.created_at,
    COALESCE(NULLIF(ch.name, ''::text), NULLIF(prof.pseudo, ''::text), 'Un personnage'::text) AS actor_name,
    COALESCE(c.title, 'Conversation'::text) AS context_title,
    '/messages'::text AS href
   FROM (((messages m
     JOIN conversations c ON ((c.id = m.conversation_id)))
     LEFT JOIN characters ch ON ((ch.id = m.sender_character_id)))
     LEFT JOIN public.v_member_directory prof ON ((prof.user_id = m.sender_id)))
UNION ALL
 SELECT 'wiki_card'::text AS type,
    (c.id)::text AS item_id,
    c.created_at,
    COALESCE(NULLIF(p.pseudo, ''::text), 'Un personnage'::text) AS actor_name,
    COALESCE(c.title, 'Carte Wiki'::text) AS context_title,
    '/wiki'::text AS href
   FROM (cards c
     LEFT JOIN public.v_member_directory p ON ((p.user_id = c.owner_id)))
  WHERE (c.status = 'published'::text)
UNION ALL
 SELECT 'new_character'::text AS type,
    (ch.id)::text AS item_id,
    ch.created_at,
    COALESCE(NULLIF(ch.name, ''::text), 'Un personnage'::text) AS actor_name,
    ch.name AS context_title,
    '/members'::text AS href
   FROM characters ch
  WHERE (COALESCE(ch.is_archived, false) = false);
