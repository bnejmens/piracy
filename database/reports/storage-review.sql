-- Aggregate only. A missing direct reference does not establish that an image is unused.
with refs(url) as (
 select avatar_url from public.characters union all select wand_image_url from public.characters
 union all select companion_avatar_url from public.characters union all select avatar_url from public.profiles
 union all select image_url from public.cards union all select url from public.pool_images
 union all select image_url from public.rp_locations union all select image_url from public.rp_zones
 union all select cover_url from public.off_playlists
), inventory as (
 select o.bucket_id, (o.metadata->>'size')::bigint bytes,
 case when exists(select from refs where position('/object/public/'||o.bucket_id||'/'||o.name in url)>0) then 'direct'
 when o.created_at > now()-interval '7 days' then 'recent'
 when split_part(o.name,'/',1) is distinct from o.owner_id then 'legacy'
 else 'review' end category
 from storage.objects o
)
select bucket_id,category,count(*) files,sum(bytes) bytes from inventory group by 1,2 order by 1,2;
