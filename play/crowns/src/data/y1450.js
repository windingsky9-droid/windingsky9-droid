// 1 January 1450. One line per faction: name | sign | colour | government | capital | land.
// Land is "CODE:Town,Town;CODE:*" with modern country codes, "*" meaning every province there that no other line names.
// Signs marked "-" are drawn by lot; the others follow the old astrologers' lists of countries (Ptolemy, William Lilly).
// Borders are simplified to whole provinces and are a game board, not a history book.
import today from './today.js'
export default {
  id: '1450', name: 'The world in 1450', year: 1450, end: 1950, apart: true, nations: today, wake: 1776, newborn: /America|Caribbean|Africa|Australia|nesia/, quiet: 'Ming;Joseon;Ashikaga Shogunate',
  blurb: 'Constantinople still stands, the Hundred Years’ War is nearly over, and no ship has crossed the Atlantic yet.',
  start: ['Ottoman Empire', 'France', 'Ming', 'Castile', 'Moscow', 'Inca Empire', 'Mali', 'Vijayanagara'],
  factions: `
England|Ari|c43c3c|M|London|GBR:London,Bristol,Norwich,Birmingham,Leeds,Manchester,Cardiff;IRL:Dublin;FRA:Bordeaux
Scotland|Can|e0b83a|M|Edinburgh|GBR:Edinburgh,Inverness
Ulster|Tau|5a9e4f|C|Belfast|GBR:Belfast
Munster|Tau|86b34a|C|Cork|IRL:Cork
France|Leo|3f63c8|M|Paris|FRA:Paris,Rouen,Reims,Tours,Poitiers,Lyon,Grenoble,Toulouse,Montpellier
Brittany|Pis|d8d4c4|M|Rennes|FRA:Rennes,Nantes
Burgundy|Can|8f2d56|M|Dijon|FRA:Dijon,Lille;BEL:*;NLD:Amsterdam,Eindhoven;LUX:*
Provence|Tau|d98e3b|M|Marseille|FRA:Marseille
Lorraine|Gem|b5a642|M|Strasbourg|FRA:Strasbourg
Castile|Sag|e2b93b|M|Valladolid|ESP:Valladolid,Gijón,Vigo,Bilbao,Salamanca,Guadalajara,Cáceres,Madrid,Badajoz,Murcia,Jaén,Seville,Las Palmas
Aragon|Sco|c9653a|M|Zaragoza|ESP:Zaragoza,Barcelona,Valencia,Palma;ITA:Cagliari,Palermo
Granada|Sco|4c8f6a|M|Granada|ESP:Granada
Guanches|-|a58a62|C|Santa Cruz de Tenerife|ESP:Santa Cruz de Tenerife
Portugal|Pis|3d8f5f|M|Lisbon|PRT:*
Milan|Leo|5b8fd6|M|Milan|ITA:Milan
Venice|Leo|3aa39a|R|Verona|ITA:Verona;HRV:Split;GRC:Heraklion
Genoa|Can|c7c0a8|R|Genoa|ITA:Genoa;FRA:Ajaccio;GRC:Lesbos
Florence|Ari|b9544b|R|Florence|ITA:Florence
Savoy|Lib|7a6fc0|M|Turin|ITA:Turin
Papal States|Leo|e8e0b8|T|Rome|ITA:Rome,Perugia,Bologna
Naples|Leo|d3a14c|M|Naples|ITA:Naples,Bari,Reggio di Calabria
Austria|Lib|d6d6d6|M|Vienna|AUT:Vienna,Linz,Innsbruck;SVN:*
Salzburg|Gem|b1787f|T|Salzburg|AUT:Salzburg
Swiss Confederacy|Tau|a34a3c|R|Bern|CHE:*
Bavaria|Sco|78a9d9|M|Munich|DEU:Munich
Franconia|Ari|8d8b5e|M|Nürnberg|DEU:Nürnberg
Württemberg|Vir|6d8a4a|M|Stuttgart|DEU:Stuttgart
Palatinate|Vir|7f6aa8|M|Saarbrücken|DEU:Saarbrücken
Hesse|Cap|a87d4d|M|Frankfurt|DEU:Frankfurt
Cologne|Sag|6f9ca8|T|Essen|DEU:Essen
Brunswick|Aqu|b8923f|M|Hanover|DEU:Hanover
Bremen|Aqu|8aa87a|T|Bremen|DEU:Bremen
Hansa|Aqu|c75f5f|R|Hamburg|DEU:Hamburg
Mecklenburg|Cap|9b7fb5|M|Rostock|DEU:Rostock
Brandenburg|Cap|6b7f8f|M|Berlin|DEU:Berlin
Saxony|Cap|57a05a|M|Dresden|DEU:Dresden,Erfurt,Magdeburg
Pomerania|Gem|a0b8c8|M|Szczecin|POL:Szczecin
Bohemia|Leo|c98b5a|M|Prague|CZE:*;POL:Wrocław
Denmark|Aqu|cf5a4e|M|København|DNK:*;SWE:Malmö
Norway|Sco|7fb0c4|M|Oslo|NOR:Oslo,Bergen,Stavanger,Trondheim;ISL:*
Sweden|Aqu|4a86c0|M|Stockholm|SWE:Stockholm,Göteborg,Linköping,Karlstad,Sundsvall,Umeå;FIN:Helsinki,Lappeenranta,Jyväskylä,Oulu
Sápmi|Aqu|9fc3b0|C|Rovaniemi|FIN:Rovaniemi;SWE:Luleå;NOR:Tromsø;RUS:Murmansk
Norse Greenland|-|c9d6de|C|Nuuk|GRL:Nuuk
Teutonic Order|Cap|e6e6e0|T|Kaliningrad|RUS:Kaliningrad;POL:Olsztyn,Gdańsk
Livonian Order|Lib|a5a5c5|T|Riga|LVA:*;EST:*
Poland|Tau|d9677f|M|Kraków|POL:Kraków,Poznań,Lublin,Katowice;UKR:Lviv,Khmelnytskyi
Masovia|Tau|c08a9e|M|Warsaw|POL:Warsaw
Lithuania|Cap|8a4f8f|M|Vilnius|LTU:*;BLR:*;POL:Białystok;UKR:Kyiv,Rivne,Zhytomyr,Chernihiv,Vinnytsya,Cherkasy,Poltava,Sumy;RUS:Smolensk,Bryansk,Kursk
Hungary|Sag|7d9e3c|M|Budapest|HUN:*;SVK:*;HRV:Zagreb;ROU:Cluj-Napoca,Brașov,Timișoara
Moldavia|Gem|b06a4a|M|Iași|ROU:Iași,Galați;MDA:*;UKR:Chernivtsi
Wallachia|Aqu|c4a24a|M|Bucharest|ROU:Bucharest,Craiova
Serbia|Can|9c4a5c|M|Belgrade|SRB:*;KOS:*
Zeta|Can|88728c|M|Podgorica|MNE:*
Bosnia|Cap|5f8c7c|M|Sarajevo|BIH:*
Albania|Cap|a83f3f|C|Tirana|ALB:*
Ottoman Empire|Vir|3f8f4a|E|Balıkesir|TUR:Balıkesir,Bursa,İzmir,Denizli,Eskişehir,Ankara,Corum,Samsun,Sivas,Antalya,Kırıkkale;BGR:*;GRC:Thessaloniki,Larissa;MKD:*
Byzantine Empire|Vir|8b3a8f|E|Istanbul|TUR:Istanbul;GRC:Athens
Knights of Rhodes|Can|d5cfc0|T|Rhodes|GRC:Rhodes
Cyprus|Tau|c9a56b|M|Nicosia|CYP:*;CYN:*
Trebizond|Can|b36fa0|M|Trabzon|TUR:Trabzon
Karaman|Vir|7aa3b5|S|Konya|TUR:Konya,Tarsus,Adana
Dulkadir|Vir|a08c50|S|Gaziantep|TUR:Gaziantep
Aq Qoyunlu|Ari|d0c9a0|H|Diyarbakır|TUR:Diyarbakır,Batman,Erzurum
Qara Qoyunlu|Vir|5c5c66|H|Tabriz|IRN:Tabriz,Urmia,Kermanshah;TUR:Van,Ağrı;IRQ:*;ARM:*;AZE:Ganca
Shirvan|Ari|7fae8a|S|Baku|AZE:Baku
Georgia|Lib|c06060|M|Tbilisi|GEO:Tbilisi,Tskhinvali
Circassia|Sco|6fa090|C|Krasnodar|RUS:Krasnodar;GEO:Sukhumi
Kumukh|-|9a8f6a|S|Makhachkala|RUS:Makhachkala,Vladikavkaz
Moscow|Aqu|3f7f4f|M|Moscow|RUS:Moscow,Nizhny Novgorod,Yaroslavl,Kostroma,Ustyug
Tver|Aqu|8faa5a|M|Tver|RUS:Tver
Ryazan|Aqu|b0a05f|M|Ryazan|RUS:Ryazan
Pskov|Aqu|7090a0|R|Pskov|RUS:Pskov
Novgorod|Aqu|c9a13f|R|Novgorod|RUS:Novgorod,Saint Petersburg,Petrozavodsk,Cherepovets,Arkhangelsk
Great Perm|-|88a89a|C|Syktyvkar|RUS:Syktyvkar
Kazan|-|58a07f|H|Kazan|RUS:Kazan,Penza
Great Horde|-|c9b070|H|Volgograd|RUS:Volgograd,Saratov,Astrakhan,Rostov,Voronezh,Samara;UKR:Luhansk,Donetsk,Kharkiv
Crimea|-|6fb7c9|H|Sevastopol|RUS:Sevastopol;UKR:Kherson,Zaporizhzhia,Mykolaiv,Odessa,Dnipro,Kropyvnytskyi
Bashkirs|-|90a060|H|Ufa|RUS:Ufa
Nogai Horde|-|d9c48a|H|Oral|KAZ:Oral,Aqtobe,Mangyshlak;RUS:Orenburg,Orsk
Sibir|-|7c8f9f|H|Yekaterinburg|RUS:Yekaterinburg,Surgut
Teleuts|-|a59a85|H|Barnaul|RUS:Barnaul,Novosibirsk
Yenisei Kyrgyz|-|b58a70|H|Krasnoyarsk|RUS:Krasnoyarsk,Novokuznetsk
Buryats|-|8aa0b8|H|Ulan-Ude|RUS:Ulan-Ude,Irkutsk,Chita
Sakha|-|b8c8d8|C|Yakutsk|RUS:Yakutsk
Chukchi|-|c8d8d0|C|Anadyr|RUS:Anadyr
Uzbek Khanate|-|b8a24f|H|Qyzylorda|KAZ:Qyzylorda,Zhezqazghan,Kostanay,Astana,Qaraghandy
Khwarazm|-|c9905f|S|Nukus|UZB:Nukus,Karakalpakstan;TKM:Balkanabat
Moghulistan|-|a86f4f|H|Almaty|KAZ:Almaty,Shymkent;KGZ:*;CHN:Aksu,Yarkand,Qiemo
Oirats|-|6f8fc0|H|Ulaangom|MNG:Ulaangom,Altai,Erdenet;CHN:Ürümqi;KAZ:Oskemen
Mongols|-|7fa8d0|H|Ulaanbaatar|MNG:Ulaanbaatar,Baruun-Urt,Choibalsan,Dalandzadgad;CHN:Baotou
Kara Del|-|c0a0a0|H|Hami|CHN:Hami
Three Guards|-|8fb09f|H|Tongliao|CHN:Tongliao,Hailar,Chifeng
Samarkand|-|4f8fa8|S|Samarkand|UZB:Samarkand,Bukhara,Tashkent,Navoi;TJK:*
Khorasan|Tau|5fae9f|S|Herat|AFG:Herat,Chaghcharan,Farah,Mazar-i-Sharif,Bamian,Kandahar;IRN:Mashhad,Shahrud,Birjand;TKM:Mary,Ashgabat,Türkmenabat
Kabul|-|8f9f5f|S|Kabul|AFG:Kabul,Ghazni,Jalalabad
Sistan|-|b09a5a|S|Zaranj|AFG:Zaranj,Lashkar Gah;IRN:Zahedan
Fars|Tau|3f9f9f|S|Shiraz|IRN:Shiraz,Isfahan,Yazd,Kerman,Qom,Tehran
Mazandaran|-|6f9f6f|S|Gorgan|IRN:Gorgan
Khuzestan|-|b08f6f|T|Ahvaz|IRN:Ahvaz
Hormuz|-|d08f5f|S|Bandar-e-Abbas|IRN:Bandar-e-Abbas
Makran|-|a89f7f|C|Chabahar|IRN:Chabahar;PAK:Turbat
Mamluk Sultanate|Pis|e0c050|S|Cairo|EGY:*;SYR:*;LBN:*;ISR:*;PSX:*;JOR:*
Hejaz|Sag|7fbf8f|T|Jeddah|SAU:Jeddah,Medina
Najd|Sag|c8a878|C|Buraydah|SAU:Buraydah,Riyadh
Jabrids|Sag|b88858|S|Dammam|SAU:Dammam,Hafar al Batin,Eastern;BHR:*;QAT:*;KWT:*
Oman|Sag|a86858|T|Muscat|OMN:Muscat;ARE:*
Hadhramaut|Sag|c0b080|S|Al Mukalla|YEM:Al Mukalla,Al Ghaydah,Hadiboh;OMN:Salalah
Zaydi Imamate|Sag|6f8f5f|T|Sanaa|YEM:Sanaa,Hajjah;SAU:Najran
Rasulid Yemen|Sag|9f5f4f|S|Aden|YEM:Aden
Morocco|Sco|b84f4f|S|Fez|MAR:*
Tlemcen|Can|c09f5f|S|Oran|DZA:Oran,Tiarat,Sefra,El Bayadh
Tunis|Can|d07f4f|S|Tunis|TUN:*;DZA:Algiers,Béjaïa,Constantine,Batna,El Oued;LBY:Tripoli,Gharyan
Cyrenaica|-|b8a080|C|Banghazi|LBY:Banghazi,Al Jawf
Fezzan|-|d0b090|S|Marzuq|LBY:Marzuq
Mali|-|e0a03f|E|Bamako|MLI:Bamako,Kayes,Ségou,Sikasso;GIN:*;GMB:*;GNB:*;SEN:Ziguinchor
Songhai|-|c0703f|M|Gao|MLI:Gao;NER:Niamey
Tuareg|-|7f8fb0|C|Timbuktu|MLI:Timbuktu,Taoudenni;MRT:Nema
Jolof|-|8fb05f|M|Dakar|SEN:Dakar
Mossi Kingdoms|-|a05f3f|C|Ouagadougou|BFA:*
Temne|-|5f9f7f|C|Freetown|SLE:*
Kru|-|6fae6f|C|Monrovia|LBR:*
Bono|-|d0a040|M|Accra|GHA:Accra;CIV:Abidjan
Dagbon|-|b07050|M|Tamale|GHA:Tamale;TGO:*
Allada|-|9fae4f|M|Cotonou|BEN:*
Oyo|-|7f9f3f|M|Ilorin|NGA:Ilorin
Benin|-|a83f2f|M|Benin City|NGA:Benin City,Lagos
Nri|-|4f9f5f|T|Calabar|NGA:Calabar
Nupe|-|5f7fae|M|Minna|NGA:Minna,Abuja
Kano|-|3f9f7f|S|Kano|NGA:Kano
Katsina|-|8f7f3f|S|Zinder|NER:Zinder,Tahoua
Kebbi|-|af8f4f|S|Sokoto|NGA:Sokoto
Zazzau|-|6f5f9f|S|Bauchi|NGA:Bauchi
Kwararafa|-|9f6f3f|C|Jalingo|NGA:Jalingo,Gombe
Bornu|-|c05f7f|S|Maiduguri|NGA:Maiduguri;NER:Diffa;TCD:Mao,N'Djamena
Bulala|-|9f8f7f|S|Ati|TCD:Ati,Abéché
Aïr|-|c0c08f|S|Agadez|NER:Agadez,Djado
Mandara|-|7fa05f|C|Garoua|CMR:Garoua
Bamileke|-|5f8f5f|C|Yaoundé|CMR:Yaoundé,Douala
Kongo|-|4f7f3f|M|Soyo|AGO:Soyo,Cabinda;COD:Kinshasa
Loango|-|6f9f4f|M|Pointe-Noire|COG:Pointe-Noire,Brazzaville;GAB:Port-Gentil
Ndongo|-|8f9f3f|M|Luanda|AGO:Luanda,Malanje
Ovimbundu|-|af9f5f|C|Huambo|AGO:Huambo,Sumbe,Lubango
Luba|-|bf6f3f|M|Mbuji-Mayi|COD:Mbuji-Mayi,Kananga,Kalemie
Lunda|-|7f5f2f|M|Kolwezi|COD:Kolwezi,Lubumbashi;AGO:Capenda-Camulemba,Luena
Kitara|-|5f8fae|M|Kampala|UGA:*
Rwanda|-|7fbf5f|M|Kigali|RWA:*
Burundi|-|af5f4f|M|Bujumbura|BDI:*
Ethiopia|Lib|c8a030|E|Addis Ababa|ETH:Addis Ababa,Bahir Dar,Adigrat,Gimbi;ERI:Asmara
Adal|Lib|5f9f5f|S|Hargeisa|SOL:Hargeisa;ETH:Dire Dawa;DJI:*
Ajuran|-|4f9fbf|S|Mogadishu|SOM:Mogadishu,Beledweyne;ETH:Gode
Majeerteen|-|8fbfcf|S|Boosaaso|SOM:Boosaaso,Gaalkacyo;SOL:Ceerigaabo
Kaffa|-|7f4f3f|M|Jima|ETH:Jima,Awasa
Alodia|-|b8a060|M|Khartoum|SDN:Khartoum,Ad Damazīn
Makuria|-|9f7f9f|M|Dongola|SDN:Dongola
Beja|-|c8b890|C|Port Sudan|SDN:Port Sudan;ERI:Keren
Darfur|-|af7f5f|S|El Fasher|SDN:El Fasher,Nyala,Geneina
Shilluk|-|6f8f8f|M|Malakal|SDS:Malakal
Dinka|-|4f6f8f|C|Wau|SDS:Wau,Yei
Mombasa|-|3fafaf|S|Nairobi|KEN:Nairobi;SOM:Kismaayo
Kilwa|-|2f8faf|S|Dar es Salaam|TZA:Dar es Salaam,Songea,Moshi;MOZ:Nampula;COM:*;FRA:Dzaoudzi
Maravi|-|af6f6f|C|Lilongwe|MWI:*;ZMB:Chipata
Mutapa|-|cf9f3f|M|Harare|ZWE:Harare;MOZ:Beira
Butua|-|9f8f4f|M|Bulawayo|ZWE:Bulawayo,Gweru
Lozi|-|5fae8f|M|Mongu|ZMB:Mongu
Sotho-Tswana|-|bf8f6f|C|Gaborone|BWA:Gaborone;ZAF:Klerksdorp,Pretoria,Bloemfontein
Nguni|-|8f3f3f|C|Durban|ZAF:Durban,Port Elizabeth;SWZ:*;LSO:*
Khoekhoe|-|cfaf7f|C|Cape Town|ZAF:Cape Town
Ovambo|-|7f7f5f|C|Ongwediva|NAM:Ongwediva;AGO:Ondjiva
Imerina|-|bf4f5f|M|Antananarivo|MDG:Antananarivo
Betsileo|-|9f5f7f|C|Antsirabe|MDG:Antsirabe
Sakalava|-|5f7f9f|C|Morondava|MDG:Morondava,Toliara
Antaimoro|-|4f9f8f|S|Farafangana|MDG:Farafangana
Delhi|Cap|8f8f4f|S|Delhi|IND:Delhi,Meerut
Lodi Punjab|Cap|4f8f3f|S|Lahore|PAK:Lahore;IND:Ludhiana
Multan|Cap|af8f3f|S|Multan|PAK:Multan
Sindh|Cap|cfae5f|S|Karachi|PAK:Karachi,Sukkur
Kalat|Cap|8f7f5f|C|Kalat|PAK:Kalat,Quetta
Swat|Cap|5f7f5f|C|Saidu|PAK:Saidu
Kashmir|Cap|5f9fcf|S|Srinagar|IND:Srinagar;PAK:Gilgit
Ladakh|Cap|9f7f5f|M|Leh|IND:Leh
Garhwal|Cap|6fae8f|M|Dehra Dun|IND:Dehra Dun
Jaunpur|Cap|bf7f3f|S|Varanasi|IND:Varanasi,Kanpur
Bihar|Cap|af5f3f|C|Patna|IND:Patna
Bengal|Cap|3f9f3f|S|Dhaka|BGD:*;IND:Kolkata
Gwalior|Cap|7f3f5f|M|Gwalior|IND:Gwalior,Agra
Mewar|Cap|df6f2f|M|Udaipur|IND:Udaipur
Marwar|Cap|ef9f4f|M|Jodhpur|IND:Jodhpur,Bikaner
Amber|Cap|df9f7f|M|Jaipur|IND:Jaipur
Malwa|Cap|5fae5f|S|Indore|IND:Indore,Bhopal
Gujarat|Cap|3fae8f|S|Ahmedabad|IND:Ahmedabad,Rajkot
Garha|Cap|7f6f3f|C|Jabalpur|IND:Jabalpur,Nagpur,Bhilai
Bahmani Sultanate|Cap|2f7f5f|S|Hyderabad|IND:Hyderabad,Sholapur,Aurangabad,Mumbai
Telangana|Cap|af7f9f|C|Warangal|IND:Warangal
Vijayanagara|Cap|df4f3f|E|Hubballi|IND:Hubballi,Bengaluru,Kolhapur,Nellore,Chennai,Coimbatore
Calicut|Cap|bf3f5f|M|Kochi|IND:Kochi
Orissa|Cap|cf7f4f|M|Bhubaneswar|IND:Bhubaneswar,Brahmapur,Amaravati
Chota Nagpur|Cap|6f7f4f|C|Jamshedpur|IND:Jamshedpur,Raurkela
Ahom|Cap|8fae3f|M|Guwahati|IND:Guwahati,Itanagar
Manipur|Cap|af4f7f|M|Aizawl|IND:Aizawl
Kathmandu|Cap|bf5f3f|M|Kathmandu|NPL:Kathmandu,Pokhara
Khasa|Cap|8f5f3f|C|Dhangarhi|NPL:Dhangarhi
Bhutan|Cap|efaf3f|T|Thimphu|BTN:*
Kotte|Cap|df8f2f|M|Colombo|LKA:Colombo
Jaffna|Cap|bf5f5f|M|Jaffna|LKA:Jaffna
Maldives|Cap|3fbfbf|S|Malé|MDV:*;IND:Kavaratti
Tibet|-|9f3f2f|T|Lhasa|CHN:Lhasa,Nagqu,Golmud
Guge|-|cf8f8f|M|Gar|CHN:Gar
Ava|-|d8b848|M|Naypyidaw|MMR:Naypyidaw,Monywa
Shan States|-|9faf6f|C|Taunggyi|MMR:Taunggyi,Namtu,Myitkyina
Hanthawaddy|-|4fae9f|M|Yangon|MMR:Yangon
Arakan|-|7f9faf|M|Sittwe|MMR:Sittwe
Ayutthaya|-|efc84f|M|Bangkok|THA:Bangkok,Ratchaburi,Chon Buri,Nakhon Ratchasima,Hat Yai
Sukhothai|-|dfaf7f|M|Phitsanulok|THA:Phitsanulok
Lan Na|-|af9f3f|M|Chiang Mai|THA:Chiang Mai,Lampang
Lan Xang|-|8f4f9f|M|Louangphrabang|LAO:*;THA:Udon Thani,Khon Kaen
Khmer Kingdom|-|5f5fae|M|Phnom Penh|KHM:*;VNM:Can Tho,Ho Chi Minh City
Champa|-|bf6fae|M|Qui Nhon|VNM:Qui Nhon
Dai Viet|-|cf3f3f|E|Hanoi|VNM:Hanoi,Hoa Binh,Da Nang
Malacca|-|3f7fae|S|Kuala Lumpur|MYS:Kuala Lumpur;SGP:*;IDN:Pekanbaru,Tanjungpinang
Pattani|-|6fbfae|S|Kota Baharu|MYS:Kota Baharu
Pasai|-|5fae3f|S|Medan|IDN:Medan
Minangkabau|-|bf8f3f|M|Padang|IDN:Padang
Palembang|-|af3f6f|M|Palembang|IDN:Palembang,Pangkalpinang
Majapahit|-|cf5f2f|E|Surabaya|IDN:Surabaya,Semarang
Sunda|-|5f8f2f|M|Jakarta|IDN:Jakarta
Bali|-|ef7f5f|M|Denpasar|IDN:Denpasar,Mataram
Banjar|-|7faf7f|M|Banjarmasin|IDN:Banjarmasin
Sukadana|-|9fbf5f|M|Pontianak|IDN:Pontianak
Kutai|-|8f8faf|M|Samarinda|IDN:Samarinda
Brunei|-|efdf4f|S|Bandar Seri Begawan|BRN:*;MYS:Miri,Kuching,Kota Kinabalu;IDN:Tarakan
Sulu|-|3f9fcf|S|Zamboanga|PHL:Zamboanga,Puerto Princesa
Maguindanao|-|2f9f6f|S|Davao|PHL:Davao,Cagayan de Oro
Tondo|-|af4f2f|M|Manila|PHL:Manila,Baguio,Naga
Cebu|-|ef9f8f|C|Bacolod|PHL:Bacolod,Iloilo,Calbayog
Gowa|-|df5f7f|M|Makassar|IDN:Makassar
Ternate|-|2f6f9f|S|Ternate|IDN:Ternate
Ambon|-|7f9f9f|C|Ambon|IDN:Ambon
Wehale|-|9f9f5f|C|Dili|TLS:*;IDN:Kupang
Biak|-|5fafaf|C|Biak|IDN:Biak
Ming|Lib|d8c040|E|Beijing|CHN:*
Jianzhou Jurchens|-|6f7faf|H|Changchun|CHN:Changchun
Haixi Jurchens|-|8f9fbf|H|Harbin|CHN:Harbin,Daqing
Wild Jurchens|-|5f6f8f|H|Jiamusi|CHN:Jiamusi,Mudanjiang;RUS:Khabarovsk,Vladivostok,Nikolayevsk
Joseon|-|4f9fdf|M|Seoul|KOR:*;PRK:*
Ainu|-|9fafbf|C|Sapporo|JPN:Sapporo,Asahikawa;RUS:Sakhalin
Ashikaga Shogunate|Lib|9f2f3f|M|Osaka|JPN:Osaka,Nagoya
Kantō|Lib|3f5f9f|M|Tokyo|JPN:Tokyo
Imagawa|Lib|5f9fbf|M|Hamamatsu|JPN:Hamamatsu
Date|Lib|2f4f7f|M|Sendai|JPN:Sendai
Andō|Lib|8f6f4f|M|Akita|JPN:Akita
Ōuchi|Lib|af2f8f|M|Hiroshima|JPN:Hiroshima
Hosokawa|Lib|4f3f8f|M|Matsuyama|JPN:Matsuyama
Shimazu|Lib|3f3f5f|M|Fukuoka|JPN:Fukuoka
Ryukyu|-|ef5f5f|M|Naha|JPN:Naha
Formosa|-|6fbf6f|C|Taipei|TWN:*
Aztec Empire|Cap|3f9f5f|E|Mexico City|MEX:Mexico City,Veracruz,Acapulco
Tarascan State|Cap|9f4f9f|M|León|MEX:León
Zapotec|Cap|cf9f9f|M|Oaxaca|MEX:Oaxaca
Chiapan|Cap|7f9f2f|C|Tuxtla Gutiérrez|MEX:Tuxtla Gutiérrez
Maya of Yucatán|Cap|2f9f9f|C|Mérida|MEX:Mérida,Campeche
Itza|Cap|4fbf7f|M|San Luis|GTM:San Luis;BLZ:*
Kʼicheʼ|Cap|bf5f9f|M|Guatemala City|GTM:Guatemala City,Cobán
Cuzcatlán|Cap|5f9f9f|M|San Salvador|SLV:*;HND:*
Nicarao|-|8fcf5f|C|Managua|NIC:*
Coclé|-|cfaf3f|C|Panama City|PAN:*;CRI:*
Huastec|Cap|df8f5f|C|Tampico|MEX:Tampico
Chichimeca|Cap|af8f8f|C|Aguascalientes|MEX:Aguascalientes,San Luis Potosí,Durango,Gómez Palacio
Tonallan|Cap|8faf9f|C|Tepic|MEX:Tepic,Culiacán
Yaqui|Cap|bf9f5f|C|Hermosillo|MEX:Hermosillo
Tarahumara|Cap|9f6f5f|C|Chihuahua|MEX:Chihuahua
Pueblo|-|cf8f4f|C|Albuquerque|USA:Albuquerque,Las Cruces
Oʼodham|-|dfbf6f|C|Phoenix|USA:Phoenix
Apache|-|af4f4f|C|El Paso|USA:El Paso
Caddo|-|6f9f5f|C|Dallas|USA:Dallas,Little Rock
Natchez|-|3f7f7f|M|Jackson|USA:Jackson,New Orleans
Coosa|-|5faf5f|C|Atlanta|USA:Atlanta
Calusa|-|4fcfbf|C|Miami|USA:Miami
Cofitachequi|-|9fcf7f|C|Charleston|USA:Charleston,Augusta
Cherokee|-|7f5f5f|C|Raleigh|USA:Raleigh
Powhatan|-|5f6faf|C|Virginia Beach|USA:Virginia Beach,Washington
Lenape|-|8f9f8f|C|Philadelphia|USA:Philadelphia
Haudenosaunee|-|6f3f8f|C|New York|USA:New York
Wampanoag|-|3f8f8f|C|Boston|USA:Boston
Shawnee|-|bf7f7f|C|Louisville|USA:Louisville,Cleveland
Illinois|-|7fae3f|C|Peoria|USA:St. Louis,Peoria,Chicago
Ojibwe|-|4f6faf|C|Duluth|USA:Duluth,Sault Ste. Marie;CAN:Thunder Bay
Odawa|-|af9f7f|C|Detroit|USA:Detroit
Dakota|-|8f3f6f|C|Minneapolis|USA:Minneapolis,Sioux Falls
Mandan|-|cfcf6f|C|Fargo|USA:Fargo
Pawnee|-|9f9f3f|C|Omaha|USA:Omaha,Kansas City
Wichita|-|bfaf5f|C|Tulsa|USA:Tulsa
Shoshone|-|7f8f6f|C|Boise|USA:Boise,Salt Lake City,Reno
Ute|-|5f5f7f|C|Denver|USA:Denver
Crow|-|3f3f3f|C|Billings|USA:Billings,Cheyenne
Salish|-|6fafcf|C|Missoula|USA:Missoula,Lewiston
Chinook|-|2f7f8f|C|Portland|USA:Portland,Seattle
Ohlone|-|efbf8f|C|San Francisco|USA:San Francisco
Chumash|-|3fbfdf|C|Los Angeles|USA:Los Angeles
Blackfoot|-|4f4f5f|C|Calgary|CAN:Calgary
Cree|-|8fbf8f|C|Winnipeg|CAN:Winnipeg,Saskatoon
Haida|-|af2f2f|C|Vancouver|CAN:Vancouver
Wendat|-|cf6f6f|C|Ottawa|CAN:Ottawa,Sudbury
Innu|-|7f9fcf|C|Montréal|CAN:Montréal
Mi'kmaq|-|efcfaf|C|Halifax|CAN:Halifax
Beothuk|-|bf3f3f|C|St. John's|CAN:St. John's
Inuit|-|dfefef|C|Iqaluit|CAN:Iqaluit,Rankin Inlet;GRL:Ilulissat
Yupik|-|bfcfdf|C|Bethel|USA:Bethel
Dene|-|9faf8f|C|Yellowknife|CAN:Yellowknife,Whitehorse;USA:Anchorage
Taíno|-|3fcf9f|C|Santo Domingo|DOM:*;HTI:*;PRI:*
Cubanacán|-|5fdf7f|C|Camagüey|CUB:*;JAM:*;BHS:*
Kalinago|-|df3f6f|C|Roseau|DMA:*;LCA:*;VCT:*;GRD:*;ATG:*;KNA:*;BRB:*;FRA:Fort-de-France
Lokono|-|6fdfaf|C|Georgetown|GUY:*;SUR:*;TTO:*;FRA:Cayenne
Caquetío|-|dfaf3f|C|Barquisimeto|VEN:Barquisimeto,Maracaibo
Caracas|-|9f7f2f|C|Caracas|VEN:Caracas,Puerto la Cruz
Muisca|-|efbf2f|M|Bogota|COL:Bogota
Tairona|-|3fdf8f|C|Barranquilla|COL:Barranquilla
Quimbaya|-|cfbf3f|C|Medellín|COL:Medellín,Cali
Pastos|-|8f7f9f|C|Pasto|COL:Pasto
Quito|-|af6f9f|M|Quito|ECU:Quito
Inca Empire|Leo|df7f1f|E|Arequipa|PER:Arequipa,Ica
Chimú|-|2faf9f|M|Trujillo|PER:Trujillo,Lima
Chachapoya|-|bfdf9f|C|Moyobamba|PER:Moyobamba
Colla|-|7f3f9f|M|La Paz|BOL:La Paz,Oruro;PER:Tacna
Moxos|-|5f9f3f|C|Santa Ana|BOL:Santa Ana
Chiriguano|-|af7f2f|C|Sucre|BOL:Sucre
Omagua|-|2f8f4f|C|Iquitos|PER:Iquitos
Marajoara|-|4fae7f|C|Belém|BRA:Belém
Potiguara|-|cf9f5f|C|Natal|BRA:Natal,Fortaleza
Tupinambá|-|9fcf3f|C|Salvador|BRA:Salvador,Recife
Tupiniquim|-|3faf5f|C|Vitória|BRA:Vitória,Belo Horizonte
Tamoio|-|7fdf5f|C|São Paulo|BRA:São Paulo
Guaraní|-|bf4f3f|C|Asunción|PRY:Asunción;BRA:Curitiba;ARG:Posadas
Charrúa|-|5fbfef|C|Montevideo|URY:*
Querandí|-|8fafdf|C|Buenos Aires|ARG:Buenos Aires,Mercedes
Diaguita|-|df9f6f|C|La Rioja|ARG:La Rioja,Tucumán;CHL:Coquimbo
Atacameño|-|dfcf9f|C|Antofagasta|CHL:Antofagasta;ARG:Salta
Mapuche|-|2f5faf|C|Santiago|CHL:Santiago;ARG:Neuquén
Tehuelche|-|9f8f9f|C|Comodoro Rivadavia|ARG:Comodoro Rivadavia,Río Gallegos
Hawaiʻi|-|ef6f3f|C|Honolulu|USA:Honolulu
Tuʻi Tonga|-|cf2f2f|E|Nuku'alofa|TON:*
Samoa|-|2f3fae|C|Apia|WSM:*
Fiji|-|6fbfef|C|Suva|FJI:*
Māori|-|1f7f5f|C|Auckland|NZL:Auckland,Tauranga,Waitangi,Wellington
Waitaha|-|3faf8f|C|Christchurch|NZL:Christchurch,Nelson,Dunedin,Invercargill
Tahiti|-|ef8fae|C|Papeete|PYF:*
Yap|-|4fafef|M|Yap State|FSM:Yap State;PLW:*
Saudeleur|-|af9fdf|T|Palikir|FSM:Palikir,Chuuk State;MHL:*
Yolŋu|-|cf5f1f|C|Darwin|AUS:Darwin
Noongar|-|df8f3f|C|Perth|AUS:Perth
Kulin|-|8f5f2f|C|Melbourne|AUS:Melbourne
Wiradjuri|-|bf6f1f|C|Orange|AUS:Orange,Canberra
Eora|-|3f8fbf|C|Sydney|AUS:Sydney
Palawa|-|6f8f3f|C|Hobart|AUS:Hobart`,
  // old names for the towns of the day; "@" moves the town on the map
  rename: `Istanbul>Constantinople;Balıkesir>Edirne@41.68,26.56;İzmir>Smyrna;Trabzon>Trebizond;Kaliningrad>Königsberg;Gdańsk>Danzig;Szczecin>Stettin;Wrocław>Breslau;Bratislava>Pressburg;Osaka>Kyoto@35.01,135.77;Tokyo>Kamakura@35.32,139.55;Hamamatsu>Sunpu;Fukuoka>Kagoshima@31.6,130.55;Mexico City>Tenochtitlan;León>Tzintzuntzan@19.62,-101.57;Arequipa>Cusco@-13.52,-71.97;Trujillo>Chan Chan;Beijing>Beijing;Seoul>Hanseong;Hanoi>Dong Kinh;Bangkok>Ayutthaya@14.35,100.57;Kuala Lumpur>Malacca@2.2,102.25;Surabaya>Trowulan;Jakarta>Sunda Kelapa;Kochi>Calicut@11.25,75.78;Hubballi>Vijayanagara@15.33,76.46;Hyderabad>Bidar@17.91,77.53;Indore>Mandu@22.33,75.42;Volgograd>Sarai;Sevastopol>Solkhat;Yekaterinburg>Chimgi-Tura@57.15,65.53;Nukus>Urgench;Harare>Zvongombe;Bulawayo>Khami;Khartoum>Soba;Mogadishu>Mogadishu;Dar es Salaam>Kilwa@-8.96,39.4;Nairobi>Mombasa@-4.0,39.5;Verona>Venice@45.6,12.2;Athens>Mystras@37.4,22.4;Oran>Tlemcen;Tepic>Tonallan@20.67,-103.35;Mumbai>Chaul;Varanasi>Jaunpur@25.75,82.68;Soyo>Mbanza Kongo@-6.27,14.24;Addis Ababa>Tegulet;Hargeisa>Zeila;Santo Domingo>Maguá;Bogota>Bacatá;Quito>Quito;Almaty>Almaliq;Minna>Bida;Ilorin>Oyo;Uppsala>Uppsala;Oslo>Oslo`,
  vassals: 'Denmark>Norway;Ottoman Empire>Wallachia;Aragon>Naples;Poland>Masovia;Mamluk Sultanate>Hejaz;Ayutthaya>Sukhothai;Bohemia>;France>Provence;Lithuania>;Majapahit>Bali;Moscow>Ryazan;Ashikaga Shogunate>Imagawa;Ashikaga Shogunate>Hosokawa;Ashikaga Shogunate>Andō;Aztec Empire>Huastec',
  allies: 'France+Scotland;Poland+Lithuania;England+Portugal;Hungary+Albania;Florence+Milan;Venice+Naples;Castile+Savoy;Austria+Bavaria;Byzantine Empire+Genoa;Mewar+Marwar;Ming+Joseon;Ōuchi+Shimazu;Timurids+;Songhai+Tuareg;Burgundy+Brittany',
  rivals: 'England/France;Ottoman Empire/Hungary;Ottoman Empire/Byzantine Empire;Ottoman Empire/Venice;Venice/Genoa;Castile/Granada;Burgundy/France;Austria/Bohemia;Moscow/Novgorod;Moscow/Kazan;Poland/Teutonic Order;Delhi/Jaunpur;Lodi Punjab/Delhi;Bahmani Sultanate/Vijayanagara;Malwa/Mewar;Ming/Oirats;Aztec Empire/Tarascan State;Inca Empire/Chimú;Inca Empire/Colla;Dai Viet/Champa;Ayutthaya/Khmer Kingdom;Ethiopia/Adal;Morocco/Portugal;Samarkand/Khorasan;Qara Qoyunlu/Aq Qoyunlu;Sweden/Denmark;Ashikaga Shogunate/Ōuchi',
  wars: 'France>England:Bordeaux',
  // people alive then for every person alive now, by country or region
  people: { world: .05, 'Northern Europe': .06, 'Western Europe': .14, 'Southern Europe': .13, 'Eastern Europe': .075, 'Northern America': .008, 'Central America': .12, 'South America': .025, Caribbean: .025, 'Western Asia': .05, 'Central Asia': .07, 'Southern Asia': .055, 'Eastern Asia': .062, 'South-Eastern Asia': .03, 'Northern Africa': .045, 'Western Africa': .045, 'Middle Africa': .035, 'Eastern Africa': .035, 'Southern Africa': .02, 'Australia and New Zealand': .02,
    FRA: .19, TUR: .1, RUS: .06, GBR: .045, IRL: .15, PER: .22, BOL: .16, JPN: .085, CHN: .062, IRN: .06, EGY: .04, SAU: .03, ARE: .02, ISR: .03 },
}
