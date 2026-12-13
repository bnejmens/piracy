-- Storage preflight can omit metadata. Final object writes include content type and size.
set local lock_timeout='4s';
create or replace function piracy_internal.image_upload_allowed(bucket text, object_key text, meta jsonb)
returns boolean language sql immutable security invoker set search_path='' as $$
 select case
   when bucket='attachments' then false
   when bucket not in ('avatars','cards') then true
   when lower(object_key) !~ '[.](jpg|jpeg|png|gif|webp|avif)$' then false
   when meta is null or meta='{}'::jsonb then true
   else coalesce(
     lower(split_part(meta->>'mimetype',';',1)) in ('image/jpeg','image/png','image/gif','image/webp','image/avif')
     and (meta->>'size')::bigint between 1 and
       case when bucket='avatars' and split_part(object_key,'/',3)='companions' then 5242880 else 3145728 end,
     false)
 end
$$;
revoke all on function piracy_internal.image_upload_allowed(text,text,jsonb) from public,anon;
grant execute on function piracy_internal.image_upload_allowed(text,text,jsonb) to authenticated;
-- Existing public files and historical owner-based deletion remain available.
drop policy "avatars auth insert" on storage.objects;
alter policy read_public on storage.objects using (bucket_id='cards');
create policy always_media_insert on storage.objects as restrictive for insert to authenticated
with check (piracy_internal.image_upload_allowed(bucket_id,name,metadata));
create policy always_media_update on storage.objects as restrictive for update to authenticated
using (bucket_id<>'attachments')
with check (piracy_internal.image_upload_allowed(bucket_id,name,metadata));
create policy always_no_attachments on storage.objects as restrictive for all to public
using (bucket_id<>'attachments') with check (bucket_id<>'attachments');
