-- Decide publication from the authenticated account, never the submitted owner.
create or replace function public.trg_cards_defaults()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.submitted_by := coalesce(auth.uid(), new.submitted_by);
    new.submitted_at := coalesce(new.submitted_at, now());
    if auth.uid() is not null and public.is_admin() then
      new.status := 'published';
      new.reviewed_by := auth.uid();
      new.reviewed_at := now();
    else
      new.status := 'pending';
      new.reviewed_by := null;
      new.reviewed_at := null;
    end if;
  elsif new.status is distinct from old.status then
    new.reviewed_by := auth.uid();
    new.reviewed_at := now();
  end if;
  return new;
end
$$;