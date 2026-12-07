-- Starter directory of Madrid clubs, managed by Nozegando (no owner) until each club signs up.
-- Sources: public guides and listings checked in December 2026. The admin reviews and edits them
-- in the admin panel; an address left empty was not confirmed by more than one source.
-- Safe to run again: a club with the same name is skipped.
insert into public.venues (owner_id, name, address, district, genres, website, status, description)
select null, v.name, v.address, v.district, v.genres, v.website, 'approved', v.description::jsonb
from (values
 ('Teatro Kapital', 'Calle de Atocha, 125', 'Atocha', '{commercial,reggaeton,house,hiphop,latin}'::text[], null,
  '{"es":"Discoteca de siete plantas junto a Atocha, con un estilo de música distinto en cada planta y terraza.","it":"Discoteca di sette piani vicino ad Atocha, con musica diversa su ogni piano e terrazza.","en":"Seven-floor club next to Atocha, with a different music style on each floor and a roof terrace."}'),
 ('Shôko Madrid', 'Calle de Toledo, 86', 'La Latina', '{reggaeton,hiphop,latin,commercial}', null,
  '{"es":"Club y sala de conciertos en La Latina, centrado en música urbana.","it":"Club e sala concerti a La Latina, centrato sulla musica urban.","en":"Club and concert venue in La Latina focused on urban music."}'),
 ('Joy Eslava', 'Calle del Arenal, 11', 'Sol', '{commercial,pop,reggaeton}', null,
  '{"es":"Discoteca en un antiguo teatro junto a la Puerta del Sol.","it":"Discoteca in un ex teatro vicino a Puerta del Sol.","en":"Club in a former theatre next to Puerta del Sol."}'),
 ('Opium Madrid', 'Calle de José Abascal, 56', 'Chamberí', '{commercial,house,reggaeton}', null,
  '{"es":"Discoteca de ambiente elegante con restaurante, reservados y música comercial y house.","it":"Discoteca elegante con ristorante, privé e musica commerciale e house.","en":"Upscale club with a restaurant, VIP tables and commercial and house music."}'),
 ('Fitz Club', 'Calle de la Princesa, 1', 'Plaza de España', '{reggaeton,commercial}', null,
  '{"es":"Discoteca junto a Plaza de España con reggaeton y música variada.","it":"Discoteca vicino a Plaza de España con reggaeton e musica varia.","en":"Club near Plaza de España playing reggaeton and mixed music."}'),
 ('Fabrik', null, 'Humanes de Madrid', '{techno,electronic}', null,
  '{"es":"Gran club de música electrónica en Humanes de Madrid, a unos 25 km del centro.","it":"Grande club di musica elettronica a Humanes de Madrid, a circa 25 km dal centro.","en":"Large electronic music club in Humanes de Madrid, about 25 km from the centre."}'),
 ('Mondo Disko', 'Calle de Barceló, 11', 'Malasaña', '{techno,house,electronic}', 'https://www.mondodisko.es',
  '{"es":"Fiestas de techno y house; comprueba la sala de cada fiesta.","it":"Serate techno e house; controlla la sala di ogni serata.","en":"Techno and house parties; check the room for each party."}'),
 ('Medias Puri', 'Plaza de Tirso de Molina, 1', 'Tirso de Molina', '{commercial,reggaeton,house}', 'https://www.mediaspuri.com',
  '{"es":"Discoteca escondida tras una falsa mercería, bajo el Teatro Nuevo Apolo.","it":"Discoteca nascosta dietro una finta merceria, sotto il Teatro Nuevo Apolo.","en":"Club hidden behind a fake haberdashery, under the Nuevo Apolo theatre."}'),
 ('Gunilla', 'Paseo de Recoletos, 16', 'Colón', '{house,commercial}', null,
  '{"es":"Club selecto cerca de Colón con house comercial.","it":"Club esclusivo vicino a Colón con house commerciale.","en":"Exclusive club near Colón with commercial house."}'),
 ('Istar', 'Calle de Serrano, 41', 'Salamanca', '{house,commercial}', null,
  '{"es":"Club del barrio de Salamanca conocido por el afro house.","it":"Club del quartiere Salamanca noto per l''afro house.","en":"Salamanca district club known for afro house."}'),
 ('Gabana', 'Calle de María de Molina, 39', 'Salamanca', '{commercial,reggaeton}', null,
  '{"es":"Discoteca del barrio de Salamanca con música comercial.","it":"Discoteca del quartiere Salamanca con musica commerciale.","en":"Salamanca district club with commercial music."}'),
 ('Rubicon', 'Calle del Cid, 7', 'Salamanca', '{commercial,house,reggaeton}', null,
  '{"es":"Club exclusivo del barrio de Salamanca, con reservados.","it":"Club esclusivo del quartiere Salamanca, con privé.","en":"Exclusive Salamanca district club with VIP tables."}'),
 ('Vandido', 'Calle de Goya, 79', 'Salamanca', '{reggaeton,commercial}', null,
  '{"es":"Discoteca del barrio de Salamanca con reggaeton y música variada.","it":"Discoteca del quartiere Salamanca con reggaeton e musica varia.","en":"Salamanca district club with reggaeton and mixed music."}'),
 ('Liberata', 'Avenida de Alberto Alcocer, 43', 'Chamartín', '{commercial,reggaeton}', null,
  '{"es":"Discoteca de música comercial y reggaeton, aforo de unas 350 personas.","it":"Discoteca di musica commerciale e reggaeton, capienza circa 350 persone.","en":"Commercial and reggaeton club for about 350 people."}'),
 ('La Riviera', 'Paseo Bajo de la Virgen del Puerto, s/n', 'Madrid Río', '{commercial,pop,reggaeton}', null,
  '{"es":"Sala de conciertos junto al río Manzanares que también abre como discoteca.","it":"Sala concerti sul fiume Manzanares che apre anche come discoteca.","en":"Concert hall by the Manzanares river that also opens as a club."}'),
 ('Goya Social Club', 'Calle de Goya, 43', 'Salamanca', '{house,techno}', null,
  '{"es":"Club pequeño e íntimo de house, deep house y techno.","it":"Club piccolo e intimo di house, deep house e techno.","en":"Small, intimate club for house, deep house and techno."}'),
 ('Cool', 'Calle de Isabel la Católica, 6', 'Sol', '{commercial,house}', null,
  '{"es":"Discoteca clásica de la noche madrileña, cerca de Sol.","it":"Discoteca storica della notte di Madrid, vicino a Sol.","en":"Long-running Madrid club near Sol."}'),
 ('Independance Club', null, 'Atocha', '{indie,rock,pop}', null,
  '{"es":"Club de indie y rock alternativo.","it":"Club indie e rock alternativo.","en":"Indie and alternative rock club."}'),
 ('Sala El Sol', 'Calle de los Jardines, 3', 'Sol', '{indie,rock,eighties}', null,
  '{"es":"Sala clásica de la noche madrileña, con conciertos y sesiones de DJ.","it":"Sala storica della notte di Madrid, con concerti e DJ set.","en":"Classic Madrid venue with concerts and DJ sets."}'),
 ('Saint Club', null, 'Salamanca', '{commercial,house}', null,
  '{"es":"Club del barrio de Salamanca con DJ, música comercial y house.","it":"Club del quartiere Salamanca con DJ, musica commerciale e house.","en":"Salamanca district club with DJs, commercial and house music."}')
) as v(name, address, district, genres, website, description)
where not exists (select 1 from public.venues x where lower(x.name) = lower(v.name));
