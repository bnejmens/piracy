set local lock_timeout = '4s';

alter table public.characters
  add column dialogue_color text not null default '#e6d4a7'
  constraint characters_dialogue_color_hex check (dialogue_color ~ '^#[0-9A-Fa-f]{6}$');
