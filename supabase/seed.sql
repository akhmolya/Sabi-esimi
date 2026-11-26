insert into public.names (name, why, meaning, author_id)
select sample.name, sample.why, sample.meaning, profile.id
from (values
  ('Нұрислам', 'Жарық пен имандылықты білдіретін әуезді есім.', 'Нұр және ислам сөздерінен құралған.', 'Нұрислам'),
  ('Әлихан', 'Тарихы терең, айбарлы әрі жылы естіледі.', 'Биік мәртебелі хан.', 'Әлихан'),
  ('Айбар', 'Қазақы мінез бен батылдықты аңғартады.', 'Айбат, айбын.', 'Айбар'),
  ('Асылжан', 'Асыл қасиет пен мейірімділікті тілейміз.', 'Асыл, аяулы жан.', 'Асылжан'),
  ('Ерасыл', 'Берік мінезді, елге сыйлы азамат болсын.', 'Ер және асыл ұғымдары.', 'Ерасыл'),
  ('Мирас', 'Ұрпаққа жалғасар жақсы мұраны еске салады.', 'Мұра, аманат.', 'Мирас'),
  ('Санжар', 'Салмақты да жігерлі естіледі.', 'Батыл, қайсар.', 'Санжар'),
  ('Рамазан', 'Мағынасы терең, көптен сүйіп қойылатын есім.', 'Қасиетті ай атауы.', 'Рамазан')
) as sample(name, why, meaning, seed_name)
join lateral (select id from public.profiles order by created_at limit 1) profile on true
where not exists (
  select 1 from public.names existing
  where lower(regexp_replace(trim(existing.name), '\s+', '', 'g')) =
    lower(regexp_replace(trim(sample.name), '\s+', '', 'g'))
);
