-- Allocate existing numbers in reading order, then let PostgreSQL issue new ones.
alter table public.rp_posts add column post_number bigint;
with ranked as (
  select id, row_number() over (order by created_at, id) as n from public.rp_posts
)
update public.rp_posts p set post_number = ranked.n from ranked where ranked.id = p.id;

alter table public.rp_posts alter column post_number set not null;
alter table public.rp_posts alter column post_number add generated always as identity;
alter table public.rp_posts add constraint rp_posts_post_number_key unique (post_number);
select setval(pg_get_serial_sequence('public.rp_posts','post_number'),
  coalesce(max(post_number),0)+1, false) from public.rp_posts;
notify pgrst, 'reload schema';