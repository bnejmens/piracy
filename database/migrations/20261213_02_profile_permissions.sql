-- Apply only after clients have switched to v_member_directory.
set local lock_timeout = '4s';
alter policy profiles_select_all on public.profiles to authenticated
using (user_id = (select auth.uid()) or (select public.is_admin()));
alter policy profiles_select_all on public.profiles rename to profiles_select_self_or_admin;
revoke all on public.profiles from public, anon, authenticated;
grant select (id,user_id,pseudo,avatar_url,genre,is_admin,active_character_id,created_at,last_seen_at,is_archived,last_activity_read_at),
update (pseudo,avatar_url,genre,is_admin,active_character_id,last_seen_at,is_archived,last_activity_read_at)
on public.profiles to authenticated;
-- Auth's on_auth_user_created creates profiles. Keep guard_profile_privileges active.
do $$
begin
  if not exists (select from pg_trigger where tgrelid='auth.users'::regclass and tgfoid='public.handle_new_user()'::regprocedure and tgenabled in ('O','A'))
    or not exists (select from pg_trigger where tgrelid='public.profiles'::regclass and tgfoid='public.guard_profile_privileges()'::regprocedure and tgenabled in ('O','A'))
  then raise exception 'Profile triggers not active'; end if;
end $$;
revoke all on public.cards from public, anon;
revoke all on public.characters from public, anon;
revoke all on public.conversations from public, anon;
revoke all on public.rp_invitations from public, anon;
revoke all on public.messages from public, anon;
revoke all on public.wiki_categories from public, anon;
revoke all on public.rp_topics from public, anon;
revoke all on public.card_collects from public, anon;
revoke all on public.off_tracks from public, anon;
revoke all on public.conversation_participants from public, anon;
revoke all on public.character_relationships from public, anon;
revoke all on public.off_playlist_favorites from public, anon;
revoke all on public.rp_zones from public, anon;
revoke all on public.rp_locations from public, anon;
revoke all on public.rp_posts from public, anon;
revoke all on public.off_playlists from public, anon;
revoke insert,update,delete,truncate,references,trigger on public.image_pools,public.pool_images from public,anon;
revoke all on public.v_activity_stream,public.v_contacts,public.v_rp_topic_participants from public,anon;
alter function public.handle_new_user() set search_path = '';
alter function public.is_admin(uuid) set search_path = '';
alter function public.set_created_by() set search_path = '';
alter function public.set_owner_id() set search_path = '';
revoke execute on function public.activate_my_character(uuid) from public, anon;
grant execute on function public.activate_my_character(uuid) to authenticated;
revoke execute on function public.add_creator_as_participant() from public, anon, authenticated;
revoke execute on function public.create_message_conversation(uuid,uuid[],text) from public, anon;
grant execute on function public.create_message_conversation(uuid,uuid[],text) to authenticated;
revoke execute on function public.create_message_conversation(uuid,uuid[],text,boolean) from public, anon;
grant execute on function public.create_message_conversation(uuid,uuid[],text,boolean) to authenticated;
revoke execute on function public.create_my_character(text) from public, anon;
grant execute on function public.create_my_character(text) to authenticated;
revoke execute on function public.create_rp_with_invitations(text,uuid,uuid[]) from public, anon;
grant execute on function public.create_rp_with_invitations(text,uuid,uuid[]) to authenticated;
revoke execute on function public.create_rp_with_soundtrack(text,uuid,uuid[],uuid) from public, anon;
grant execute on function public.create_rp_with_soundtrack(text,uuid,uuid[],uuid) to authenticated;
revoke execute on function public.guard_off_playlist_character() from public, anon, authenticated;
revoke execute on function public.guard_profile_privileges() from public, anon, authenticated;
revoke execute on function public.guard_rp_soundtrack_public() from public, anon, authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;
revoke execute on function public.is_admin(uuid) from public, anon;
grant execute on function public.is_admin(uuid) to authenticated;
revoke execute on function public.is_conv_creator(uuid) from public, anon;
grant execute on function public.is_conv_creator(uuid) to authenticated;
revoke execute on function public.maintain_rp_archive_state() from public, anon, authenticated;
revoke execute on function public.my_conversation_ids() from public, anon;
grant execute on function public.my_conversation_ids() to authenticated;
revoke execute on function public.pool_images_ensure_pool() from public, anon, authenticated;
revoke execute on function public.reject_edits_on_archived_rp() from public, anon, authenticated;
revoke execute on function public.rp_investigation_action(uuid,text,jsonb) from public, anon;
grant execute on function public.rp_investigation_action(uuid,text,jsonb) to authenticated;
revoke execute on function public.set_conversation_creator() from public, anon, authenticated;
revoke execute on function public.set_created_by() from public, anon, authenticated;
revoke execute on function public.set_owner_and_creator() from public, anon, authenticated;
revoke execute on function public.set_owner_id() from public, anon, authenticated;
revoke execute on function public.trg_cards_defaults() from public, anon, authenticated;
revoke execute on function public.trg_pool_images_defaults() from public, anon, authenticated;
revoke execute on function public.trg_rp_topics_defaults() from public, anon, authenticated;

-- Client roles never need table maintenance privileges.
revoke truncate,references,trigger on public.profiles from authenticated;
revoke truncate,references,trigger on public.cards from authenticated;
revoke truncate,references,trigger on public.characters from authenticated;
revoke truncate,references,trigger on public.conversations from authenticated;
revoke truncate,references,trigger on public.rp_invitations from authenticated;
revoke truncate,references,trigger on public.messages from authenticated;
revoke truncate,references,trigger on public.pool_images from authenticated;
revoke truncate,references,trigger on public.wiki_categories from authenticated;
revoke truncate,references,trigger on public.rp_topics from authenticated;
revoke truncate,references,trigger on public.card_collects from authenticated;
revoke truncate,references,trigger on public.off_tracks from authenticated;
revoke truncate,references,trigger on public.conversation_participants from authenticated;
revoke truncate,references,trigger on public.character_relationships from authenticated;
revoke truncate,references,trigger on public.image_pools from authenticated;
revoke truncate,references,trigger on public.off_playlist_favorites from authenticated;
revoke truncate,references,trigger on public.rp_zones from authenticated;
revoke truncate,references,trigger on public.rp_locations from authenticated;
revoke truncate,references,trigger on public.rp_posts from authenticated;
revoke truncate,references,trigger on public.off_playlists from authenticated;
