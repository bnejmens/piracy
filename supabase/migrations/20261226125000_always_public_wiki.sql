-- Authorised launch batch. Later submissions still require moderation.
update public.cards set status='published' where status='pending' and id in (
  '0415ae7c-1a9c-4699-ba2b-4f6438607bc3',
  '07899642-9281-4dc6-9423-697fab2ad3e0',
  '0cae2ab0-9563-4b98-8f2b-84b5cd1bc701',
  '14744517-a283-43dc-9a6e-0479e9efa270',
  '19271289-b6f3-483e-a1cc-71a0ceb37755',
  '22cc1e6b-1188-4218-88b5-1fb3e5f64218',
  '22fb3b3b-ccdf-4d31-b658-04f7f0c1f4bb',
  '2775132e-2ffd-432e-a033-3067c862547e',
  '2a169160-0fd3-4cc4-a3bf-0e69a6ecf3e9',
  '2a9f0924-6698-42b3-b6cc-242aafd23b10',
  '2f724c21-8bcc-45c7-8a5b-833e776597ae',
  '399242d5-9b53-4cd5-90b2-cded7eb07b61',
  '39adbb90-af07-4f1c-b11c-b6abba98fea3',
  '3c45ea94-c033-46c4-b2f4-f4a15c11ee4c',
  '40786236-bf93-4d21-abfd-792f9575b37b',
  '5044f19e-5c56-4cdb-be51-9bb4716f88fa',
  '5ba0ecd8-72d1-4395-960e-099bf5a95b07',
  '5cdf84f6-b321-4097-a203-fa81b04c5955',
  '6e0d051c-d2c1-4e27-8b7f-8f4304846e0c',
  '6e4b9414-d03d-48a0-bc04-7a1571bf2af6',
  '707613ff-5284-4e0b-babb-a340f429fc40',
  '750fd03e-e212-480b-b430-f629539c90b4',
  '7aa569d5-e6af-4fd1-905a-7499a2019473',
  '80457892-3192-4663-bc7c-dac46c3498dd',
  '815b909a-b012-42e3-8a43-7607ea3760b8',
  '82594185-151f-46c4-aea7-ff31ff07930c',
  '82c69c99-c8de-4cd2-8cfc-a7a3fc5e280f',
  '82fdaf20-2f93-48b6-ab2c-fd974d05c87c',
  '859f13ec-c947-4f51-a2d8-99a295265269',
  '8db542b7-dc30-4370-9467-004c66592a41',
  '8f53b39e-aa62-4b20-9da7-ed3df113b90f',
  '96f17021-58a7-4ccd-907a-7ed68942ed21',
  '9abc7f4d-9ba4-4d28-a97d-05dea6e6aac1',
  'a07693f0-db7e-4110-a495-e1b0c27a74b6',
  'a90101ae-5ecb-4890-a6fb-366a0b4e5b3a',
  'ac8fa38a-2347-484e-947d-75ff7c80c034',
  'b0ff9244-b3f1-4dc9-922b-50605b0b7ad8',
  'b30ff3da-a6e1-4139-b157-75d94cd180bc',
  'b8587dc9-24d5-4aac-8191-1c22f28168ca',
  'b85fe19b-2f0c-4b33-8bde-b1421b429258',
  'b9fc43be-3bec-49f8-a57e-80e09e84ab35',
  'bb08e1f6-f1c1-4ec2-836d-cd82d96fafb4',
  'bd8852ed-580e-422a-8515-22d8f483fcd4',
  'c7fc0329-5b60-4ab7-b1c2-49375c858ac4',
  'd1419da0-aadf-4914-8f76-2b389932cc48',
  'd573ed07-68f1-413c-a958-752c23fb56ed',
  'd96c6855-ac15-4add-988f-747338225f10',
  'da83d563-b8d9-4b84-b18d-29369f1f00ef',
  'e0376d43-786f-43f5-9f8e-aa7ff5ee1dd0',
  'e6735b58-ccf5-4b75-9643-157a2eff73ed',
  'e8eedf90-8628-4413-981c-86f52bca1060',
  'f1ef44d3-8abf-4a3b-805b-8abcb92aee85',
  'f6f1d35d-5ef0-4c56-8aa4-d90378169232',
  'fc9f54e1-bd11-4bc2-b374-f08164fd7027',
  'fec8c1c5-6ac0-4038-99ae-1f1b8c288a54'
);

-- Public projection only. Neither anonymous table access nor personal columns.
create function public.always_wiki_public()
returns table(id uuid, title text, description text, category text, subcategory text,
  sub_subcategory text, category_paths jsonb, image_url text, rarity text)
language sql stable security definer set search_path = ''
as $$
  select c.id, c.title::text, c.description::text, c.category::text, c.subcategory::text,
    c.sub_subcategory::text, c.category_paths::jsonb, c.image_url::text, c.rarity::text
  from public.cards c where c.status='published' order by c.title, c.id
$$;
revoke all on function public.always_wiki_public() from public;
grant execute on function public.always_wiki_public() to anon, authenticated;
notify pgrst, 'reload schema';