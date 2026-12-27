// 4 August 1914: the war has just spread from Serbia to the great powers. Same format as y1450.js.
// Colonies belong to their empires; the self-governing dominions, India and Egypt are vassals, so that they can be played.
import today from './today.js'
export default {
  id: '1914', name: 'The empires in 1914', year: 1914, month: 8, day: 4, end: 2050, nations: today, oneEach: true,
  blurb: 'Nine empires hold most of the land on Earth, and the first weeks of the Great War are starting.',
  start: ['German Empire', 'United Kingdom', 'France', 'Russian Empire', 'Austria-Hungary', 'Ottoman Empire', 'United States', 'Japan'],
  factions: `
United Kingdom|Tau|c8443c|M|London|GBR:*;IRL:*;KEN:*;UGA:*;ZMB:*;ZWE:*;MWI:*;BWA:*;LSO:*;SWZ:*;NGA:*;GHA:*;SLE:*;GMB:*;SDN:*;SDS:*;SOL:*;CYP:*;CYN:*;MLT:*;YEM:Aden,Al Mukalla,Al Ghaydah,Hadiboh;KWT:*;BHR:*;QAT:*;ARE:*;MYS:*;SGP:*;BRN:*;HKG:*;JAM:*;BHS:*;TTO:*;BRB:*;GRD:*;LCA:*;VCT:*;ATG:*;DMA:*;KNA:*;GUY:*;BLZ:*;FJI:*;SLB:*;TON:*;KIR:*;MUS:*;SYC:*;VUT:*;MDV:*;LKA:*;MMR:*
India|Cap|d98a3c|M|Delhi|IND:*;PAK:*;BGD:*
Canada|Can|d9776c|M|Ottawa|CAN:*;CAN:Ottawa
Australia|Aqu|e0a34a|M|Sydney|AUS:*;PNG:Port Moresby,Daru
New Zealand|Aqu|5fb0a0|M|Wellington|NZL:*
South Africa|Gem|b8a24a|M|Pretoria|ZAF:*
Egypt|Pis|d8c87a|M|Cairo|EGY:*
France|Leo|3f63c8|R|Paris|FRA:*;DZA:*;TUN:*;MAR:*;MRT:*;SEN:*;MLI:*;GIN:*;CIV:*;BFA:*;NER:*;TCD:*;CAF:*;COG:*;GAB:*;BEN:*;MDG:*;DJI:*;COM:*;VNM:*;LAO:*;KHM:*;NCL:*;PYF:*
German Empire|Ari|5c6470|E|Berlin|DEU:*;POL:Szczecin,Poznań,Wrocław,Katowice,Gdańsk,Olsztyn;RUS:Kaliningrad;FRA:Strasbourg;TZA:*;RWA:*;BDI:*;NAM:*;CMR:*;TGO:*;PNG:Wewak,Madang,Kimbe,Kavieng,Lorengau,Arawa;WSM:*;PLW:*;FSM:*;MHL:*
Austria-Hungary|Lib|d8d2c0|E|Vienna|AUT:*;HUN:*;CZE:*;SVK:*;SVN:*;HRV:*;BIH:*;ROU:Cluj-Napoca,Brașov,Timișoara;POL:Kraków;UKR:Lviv,Chernivtsi
Russian Empire|Aqu|4f8f55|E|Saint Petersburg|RUS:*;FIN:*;EST:*;LVA:*;LTU:*;BLR:*;UKR:*;MDA:*;POL:Warsaw,Lublin,Białystok;GEO:*;ARM:*;AZE:*;KAZ:*;KGZ:*;TKM:*;TJK:*;UZB:*;TUR:Ağrı
Bukhara|-|b89a5a|S|Bukhara|UZB:Bukhara;TJK:Dushanbe
Khiva|-|8fae7f|S|Nukus|UZB:Nukus
Ottoman Empire|Vir|8fae4f|E|Istanbul|TUR:*;SYR:*;LBN:*;ISR:*;PSX:*;JOR:*;IRQ:*;SAU:Jeddah,Medina;YEM:Sanaa,Hajjah
Nejd|Sag|c8b070|S|Riyadh|SAU:Riyadh,Buraydah,Dammam,Eastern
Jabal Shammar|Sag|a89060|S|Hafar al Batin|SAU:Hafar al Batin
Asir|Sag|b08f6f|S|Najran|SAU:Najran
Oman|Sag|a86858|S|Muscat|OMN:*
Italy|Gem|5fae6f|M|Rome|ITA:*;LBY:*;ERI:*;SOM:*;GRC:Rhodes
Senussi Order|-|d0b48f|T|Al Jawf|LBY:Al Jawf
Spain|Sag|e2b93b|M|Madrid|ESP:*;SAH:*;GNQ:*
Portugal|Pis|3d8f7f|R|Lisbon|PRT:*;AGO:*;MOZ:*;GNB:*;CPV:*;STP:*;TLS:*
Belgium|Can|c9a53f|M|Brussels|BEL:*;COD:*
Netherlands|Tau|e08a3f|M|Amsterdam|NLD:*;IDN:*;SUR:*;CUW:*
Luxembourg|Can|9fc3d8|M|Luxembourg|LUX:*
Switzerland|Leo|b0504a|R|Bern|CHE:*
Denmark|Gem|cf6a5e|M|København|DNK:*;ISL:*;GRL:*
Norway|Tau|7fb0c4|M|Oslo|NOR:*
Sweden|Gem|4a86c0|M|Stockholm|SWE:*
Serbia|Aqu|9c5a6c|M|Belgrade|SRB:*;KOS:*;MKD:*
Montenegro|Can|7f8f9f|M|Podgorica|MNE:*
Albania|Sag|a83f3f|M|Tirana|ALB:*
Greece|Ari|6fa3d9|M|Athens|GRC:*
Bulgaria|Pis|6f9f5f|M|Sofia|BGR:*
Romania|Sag|d8c04a|M|Bucharest|ROU:*
United States|Can|4f7fbf|R|Washington|USA:*;PHL:*;PRI:*
Mexico|Vir|3f9f6f|R|Mexico City|MEX:*
Guatemala|Vir|6fbfd0|R|Guatemala City|GTM:*
Honduras|Vir|7f9fcf|R|Tegucigalpa|HND:*
El Salvador|Vir|5f7fb0|R|San Salvador|SLV:*
Nicaragua|Vir|8fb0d8|R|Managua|NIC:*
Costa Rica|Vir|5f9f8f|R|San José|CRI:*
Panama|Sco|c06f7f|R|Panama City|PAN:*
Cuba|Cap|c8508f|R|Havana|CUB:*
Haiti|Cap|7f5fae|R|Port-au-Prince|HTI:*
Dominican Republic|Pis|5f6fae|R|Santo Domingo|DOM:*
Colombia|Can|e0c84f|R|Bogota|COL:*
Venezuela|Can|b0703f|R|Caracas|VEN:*
Ecuador|Leo|d0a86f|R|Quito|ECU:*
Peru|Leo|cf5f4f|R|Lima|PER:*
Bolivia|Leo|7fae3f|R|La Paz|BOL:*
Brazil|Vir|4fae5f|R|São Paulo|BRA:*
Paraguay|Tau|bf7f6f|R|Asunción|PRY:*
Uruguay|Vir|8fc8e0|R|Montevideo|URY:*
Argentina|Can|7fc0e8|R|Buenos Aires|ARG:*
Chile|Vir|a04f5f|R|Santiago|CHL:*
Japan|Aqu|e06f6f|E|Tokyo|JPN:*;KOR:*;PRK:*;TWN:*
China|Lib|e0c860|R|Beijing|CHN:*
Mongolia|Can|a87f4f|T|Ulaanbaatar|MNG:*
Tibet|-|9f3f2f|T|Lhasa|CHN:Lhasa,Nagqu,Gar
Siam|Sag|d9b86f|M|Bangkok|THA:*
Persia|Tau|5fae9f|M|Tehran|IRN:*
Afghanistan|Leo|7f8f5f|M|Kabul|AFG:*
Nepal|Vir|bf5f4f|M|Kathmandu|NPL:*
Bhutan|Sag|efaf4f|M|Thimphu|BTN:*
Ethiopia|Gem|c8a030|E|Addis Ababa|ETH:*
Liberia|Leo|7f6fae|R|Monrovia|LBR:*
Darfur|-|af7f5f|S|El Fasher|SDN:El Fasher,Nyala,Geneina`,
  rename: 'Saint Petersburg>Petrograd;Istanbul>Constantinople;Kaliningrad>Königsberg;Gdańsk>Danzig;Szczecin>Stettin;Wrocław>Breslau;Poznań>Posen;Lviv>Lemberg;Volgograd>Tsaritsyn;Astana>Akmolinsk;Almaty>Verny;Oslo>Kristiania;Ho Chi Minh City>Saigon;Jakarta>Batavia;Kinshasa>Léopoldville;Maputo>Lourenço Marques;Yekaterinburg>Yekaterinburg;Dushanbe>Hisar;Seoul>Keijō;Helsinki>Helsingfors;Tallinn>Reval;Zagreb>Agram;Bratislava>Pressburg;Thessaloniki>Salonica;İzmir>Smyrna;Ankara>Angora;Chennai>Madras;Mumbai>Bombay;Kolkata>Calcutta;Yangon>Rangoon;Harare>Salisbury;Lubumbashi>Élisabethville;Nukus>Khiva;Nizhny Novgorod>Nizhny Novgorod;Hafar al Batin>Haʼil@27.5,41.7;Mumbai>Bombay',
  vassals: 'United Kingdom>India;United Kingdom>Canada;United Kingdom>Australia;United Kingdom>New Zealand;United Kingdom>South Africa;United Kingdom>Egypt;Russian Empire>Bukhara;Russian Empire>Khiva;Ottoman Empire>Jabal Shammar',
  allies: 'France+Russian Empire;France+United Kingdom;United Kingdom+Russian Empire;German Empire+Austria-Hungary;Serbia+Russian Empire;Serbia+Montenegro;Belgium+United Kingdom;Belgium+France;United Kingdom+Portugal;United Kingdom+Japan;German Empire+Ottoman Empire',
  rivals: 'German Empire/France;German Empire/United Kingdom;German Empire/Russian Empire;Austria-Hungary/Serbia;Austria-Hungary/Russian Empire;Ottoman Empire/Greece;Ottoman Empire/Russian Empire;Bulgaria/Serbia;Bulgaria/Romania;Italy/Austria-Hungary;Italy/Senussi Order;Japan/China;China/Tibet;China/Mongolia;Peru/Chile;Bolivia/Paraguay;Nejd/Jabal Shammar',
  wars: 'Austria-Hungary,German Empire>Serbia,Montenegro,Russian Empire,France,United Kingdom,Belgium,India,Canada,Australia,New Zealand,South Africa:Belgrade',
  // years behind the most modern armies and offices of the day
  late: 'Russian Empire 9;Italy 4;Spain 10;Portugal 14;Japan 5;Ottoman Empire 18;Serbia 12;Montenegro 22;Albania 35;Greece 12;Bulgaria 12;Romania 12;India 18;Egypt 22;South Africa 8;China 34;Siam 30;Persia 45;Afghanistan 60;Nepal 60;Bhutan 80;Mongolia 80;Tibet 80;Bukhara 55;Khiva 60;Nejd 70;Jabal Shammar 70;Asir 70;Oman 60;Senussi Order 70;Darfur 70;Ethiopia 45;Liberia 45;Mexico 16;Guatemala 26;Honduras 28;El Salvador 26;Nicaragua 28;Costa Rica 22;Panama 22;Cuba 16;Haiti 34;Dominican Republic 28;Colombia 22;Venezuela 22;Ecuador 26;Peru 20;Bolivia 28;Brazil 14;Paraguay 28;Uruguay 12;Argentina 9;Chile 10',
  // output per person, with a poor farming country of the day at about 0.6 (after the Maddison Project's figures for 1913)
  wealth: { world: .6, 'Northern Europe': 1.6, 'Western Europe': 1.75, 'Southern Europe': 1.1, 'Eastern Europe': .95, 'Northern America': 2.35, 'Central America': .8, 'South America': .9, Caribbean: .85, 'Australia and New Zealand': 2.3, 'Southern Africa': .9,
    GBR: 2.25, BEL: 1.97, NLD: 1.9, CHE: 2, DNK: 1.85, SWE: 1.55, NOR: 1.3, FRA: 1.7, DEU: 1.75, AUT: 1.7, ITA: 1.35, ESP: 1.15, PRT: .83, HUN: 1.15, CZE: 1.6, RUS: .92, JPN: .88, KOR: .65, TWN: .65, CHN: .52, IND: .58, TUR: .82, EGY: .7, ARG: 1.8, CHL: 1.4, URY: 1.6, BRA: .66, MEX: 1 },
  people: { world: .25, 'Northern Europe': .8, 'Western Europe': .85, 'Southern Europe': .65, 'Eastern Europe': .62, 'Northern America': .28, 'Central America': .11, 'South America': .12, Caribbean: .2, 'Western Asia': .13, 'Central Asia': .17, 'Southern Asia': .165, 'Eastern Asia': .3, 'South-Eastern Asia': .15, 'Northern Africa': .13, 'Western Africa': .1, 'Middle Africa': .1, 'Eastern Africa': .09, 'Southern Africa': .12, 'Australia and New Zealand': .2,
    FRA: .6, DEU: .75, GBR: .63, IRL: .9, JPN: .42, CHN: .31, RUS: .6, TUR: .18, EGY: .12, SAU: .06, ARE: .02, ISR: .08 },
}
