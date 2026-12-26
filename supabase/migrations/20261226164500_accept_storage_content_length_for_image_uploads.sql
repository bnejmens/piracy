CREATE OR REPLACE FUNCTION piracy_internal.image_upload_allowed(bucket text, object_key text, meta jsonb)
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
 select case
   when bucket='attachments' then false
   when bucket not in ('avatars','cards') then true
   when lower(object_key) !~ '[.](jpg|jpeg|png|gif|webp|avif)$' then false
   when meta is null or meta='{}'::jsonb then true
   -- Supabase Storage checks permissions before uploading and again with
   -- the actual object metadata. Multipart streams may initially have
   -- only a MIME type. Never substitute a declared length for a final size.
   when not coalesce(lower(split_part(meta->>'mimetype',';',1)) in
     ('image/jpeg','image/png','image/gif','image/webp','image/avif'),false) then false
   when not (meta ? 'size') and meta->>'contentLength' is null then
     (meta - array['mimetype','contentLength','contentEncoding','expires']) = '{}'::jsonb
   when not coalesce((case when meta ? 'size' then meta->>'size' else meta->>'contentLength' end)
     ~ '^[0-9]{1,16}$',false) then false
   else (case when meta ? 'size' then meta->>'size' else meta->>'contentLength' end)::bigint between 1 and
       case when bucket='avatars' and split_part(object_key,'/',3)='companions' then 5242880 else 3145728 end
 end
$function$;
