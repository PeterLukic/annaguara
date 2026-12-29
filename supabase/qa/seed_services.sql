-- QA only. Import missing slugs and their original translations in one transaction.
-- Existing rows (including archived records) and administrator edits are preserved.
begin;
lock table public.services in share row exclusive mode;
with fixture(slug, kind, capacity, pricing, term, cents, minutes, image, original_position, active, copy) as (values
  ('individual', 'individual', 1, 'perBooking', 'participants', 6000, 60, '/images/individual-session.png', 1, true, '{"en":{"name":"Individual session","short":"A calm one-to-one space shaped around your present rhythm and agreed intentions.","full":"This one-to-one session offers time for quiet conversation and reflection. At the start, we agree on what you would like to focus on and shape the session around your pace."},"sl":{"name":"Individualni tretma","short":"Miren individualni prostor, zasnovan okoli vašega trenutnega ritma in dogovorjenih ciljev.","full":"Individualno srečanje je namenjeno mirnemu pogovoru in razmisleku. Na začetku skupaj določimo, čemu želite nameniti čas, in srečanje prilagodimo vašemu ritmu."}}'),
  ('children', 'group', 10, 'perParticipant', 'children', 2000, 75, '/images/creative-children.png', 2, true, '{"en":{"name":"Creative workshops for children","short":"Playful exploration of colour, shape, and materials in a safe and encouraging environment.","full":"Children explore colour, shape, and materials in a small group. Each child has time to try out an idea and develop it at their own pace."},"sl":{"name":"Ustvarjalne delavnice za otroke","short":"Igrivo raziskovanje barv, oblik in materialov v varnem, spodbudnem okolju.","full":"Otroci v majhni skupini raziskujejo barve, oblike in materiale. Vsak ima čas, da v svojem ritmu preizkusi zamisel in ji da svojo obliko."}}'),
  ('growth', 'group', 15, 'perBooking', 'participants', 5000, 90, '/images/personal-growth.png', 3, true, '{"en":{"name":"Personal development workshops","short":"Guided group gatherings for reflection, creativity, and supportive connection.","full":"A guided small-group gathering combines reflection with creative work. There is time to develop your own ideas and talk with other participants."},"sl":{"name":"Delavnice za osebno rast","short":"Vodena skupinska srečanja za razmislek, ustvarjalnost in podporno povezovanje.","full":"Vodeno srečanje v majhni skupini združuje razmislek in ustvarjalno delo. Dovolj časa je za lastne zamisli in pogovor z drugimi udeleženci."}}'),
  ('harmony', 'individual', 1, 'perBooking', 'participants', 4500, 45, '/images/relaxation-harmony.png', 4, true, '{"en":{"name":"Relaxation and harmony","short":"A gentle pause from the pace of everyday life and an invitation to settle in a welcoming setting.","full":"This session gives you time and a quiet space to step away from your everyday pace. It offers an opportunity to rest and settle in a welcoming setting."},"sl":{"name":"Sprostitev in harmonija","short":"Nežen odmik od vsakdanjega tempa in povabilo k umiritvi v prijetnem okolju.","full":"Srečanje vam ponuja čas in miren prostor za odmik od vsakdanjega tempa. Namenjeno je počitku in umiritvi v prijetnem okolju."}}'),
  ('group-meditation', 'group', 12, 'perParticipant', 'participants', 0, 45, '/images/relaxation-harmony.png', 5, true, '{"en":{"name":"Group meditation","short":"A free guided meditation in a group.","full":"Take a quiet moment together with breathing exercises and a guided meditation."},"sl":{"name":"Skupinska meditacija","short":"Brezplačna vodena meditacija v skupini.","full":"Na skupinskem srečanju bomo z dihalnimi vajami in vodeno meditacijo poiskali trenutek miru."}}')
), missing as (
  select f.*, (select count(*) from public.services where archived_at is null)
       + row_number() over (order by original_position) as position
  from fixture f where not exists (select 1 from public.services s where s.slug = f.slug)
), inserted as (
  insert into public.services(slug, service_type, default_capacity, pricing_mode, participant_term,
                              unit_cents, duration_min, image_path, position, active)
  select slug, kind, capacity, pricing, term, cents, minutes, image, position, active from missing
  returning id, slug
)
insert into public.service_translations(service_id, locale, name, short_description, full_description)
select i.id, t.key, t.value->>'name', t.value->>'short', t.value->>'full'
from inserted i join fixture f using(slug) cross join lateral jsonb_each(f.copy::jsonb) t;
commit;
