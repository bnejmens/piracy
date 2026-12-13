begin;
set local role authenticated;
do $$
begin
 if not piracy_internal.image_upload_allowed('avatars','u/pools/a/img.webp',null)
 or not piracy_internal.image_upload_allowed('avatars','u/c/avatars/a.gif','{"mimetype":"image/gif","size":3145728}')
 or not piracy_internal.image_upload_allowed('avatars','u/c/companions/a.png','{"mimetype":"image/png","size":5242880}')
 or piracy_internal.image_upload_allowed('avatars','u/c/avatars/a.jpg','{"mimetype":"image/jpeg","size":3145729}')
 or piracy_internal.image_upload_allowed('avatars','u/c/avatars/a.jpg','{"mimetype":"text/html","size":20}')
 or piracy_internal.image_upload_allowed('cards','u/a.svg',null)
 or piracy_internal.image_upload_allowed('attachments','u/a.png',null)
 then raise exception 'Media controls failed'; end if;
end $$;
reset role;
select count(*)=0 as empty_attachments from storage.objects where bucket_id='attachments';
rollback;
