/* Nabız — içerik verisi (BKVEF 2026 · Sağlık Komitesi) */

/* Videolar: tek liste. Adımlar `vid: '<anahtar>'` ile bağlanır; tahta ve chair paneli de buradan okur. */
window.NB_VIDEOS = {
  'konu-tanitimi': { src: 'video/konu-tanitimi.mp4', poster: 'video/konu-tanitimi-poster.jpg', label: 'Konu tanıtımı · İlaç neden yok?' },
  'kayip-kutu': { src: 'video/kayip-kutu.mp4', poster: 'video/kayip-kutu-poster.jpg', label: 'Hikâye · Kayıp Kutu' },
  'ilac-fiyati': { src: 'video/ilac-fiyati.mp4', poster: 'video/ilac-fiyati-poster.jpg', label: 'İlacın fiyatı nasıl belirlenir?' },
  'akt-yazimi': { src: 'video/akt-yazimi.mp4', poster: 'video/akt-yazimi-poster.jpg', label: 'AKT nasıl yazılır?' },
  'lego-yontemi': { src: 'video/lego-yontemi.mp4', poster: 'video/lego-yontemi-poster.jpg', label: 'Lego yöntemi' },
  'genel-kurul': { src: 'video/genel-kurul.mp4', poster: 'video/genel-kurul-poster.jpg', label: 'Genel Kurul nasıl işler?' },
  'kural-kitapcigi': { src: 'video/kural-kitapcigi.mp4', poster: 'video/kural-kitapcigi-poster.jpg', label: 'III. BKVEF Kural Kitapçığı' }
};

window.GL_TERMS = [
  { t: 'Orijinal ilaç', ic: '🧬', d: 'Bir firmanın araştırıp geliştirdiği, klinik araştırmalardan geçip ilk kez ruhsat alan ilaç.', ex: 'Yeni bir kanser ilacı ilk çıktığında yalnızca orijinal hâli vardır.' },
  { t: 'Eşdeğer (jenerik) ilaç', ic: '💊', d: 'Orijinal ilaçla aynı etken maddeyi, aynı miktarda içeren ve aynı amaçla kullanılan, genelde daha ucuz ilaç.', ex: 'Patent süresi bitince başka firmalar aynı ilacı üretebilir.' },
  { t: 'Biyobenzer ilaç', ic: '🧪', d: 'Canlı hücrelerle üretilen biyolojik bir ilaca kalite ve güvenlik bakımından çok benzeyen ilaç.', ex: 'Bazı insülin ve romatizma ilaçlarının biyobenzerleri vardır.' },
  { t: 'Etken madde (API)', ic: '⚗️', d: 'İlacın tedavi edici etkisini sağlayan asıl kimyasal ya da biyolojik bileşen.', ex: 'Türkiye\'de üretilen ilaçların etken maddelerinin büyük kısmı yurt dışından gelir.' },
  { t: 'Biyoeşdeğerlik', ic: '⚖️', d: 'İki ilacın etken maddeyi vücuda benzer hızda ve miktarda ulaştırdığının bilimsel olarak gösterilmesi.', ex: 'Bir eşdeğer ilaç ruhsat almadan önce biyoeşdeğerlik çalışması yapar.' },
  { t: 'Ruhsat', ic: '📜', d: 'Bir ilacın satılabilmesi için TİTCK\'nın verdiği izin. Ruhsat, ilacın rafta olacağını garanti etmez.', ex: 'Ruhsatı olan bir ilaç, firma getirmezse eczanede bulunmaz.' },
  { t: 'TİTCK', ic: '🏛️', d: 'Türkiye İlaç ve Tıbbi Cihaz Kurumu: ilaçların ruhsatından, fiyatından ve piyasa denetiminden sorumlu kurum.', ex: 'Bir firma ilacı piyasaya veremeyecekse bunu TİTCK\'ya önceden bildirmek zorundadır.' },
  { t: 'Referans fiyat sistemi', ic: '🌍', d: 'İlaç fiyatının, seçilmiş Avrupa ülkelerindeki fiyatlara bakılarak belirlenmesi.', ex: 'Referans ülkelerdeki en düşük fiyat, Türkiye\'deki fiyatın çıkış noktası olur.' },
  { t: 'İlaç avrosu', ic: '💶', d: 'İlaç fiyatları hesaplanırken kullanılan sabit avro değeri: önceki yılın ortalama avro kurunun %65\'i.', ex: '1 Nisan 2026\'dan itibaren 29,12 TL — piyasadaki avronun epey altında.' },
  { t: 'Kur farkı', ic: '📉', d: 'Türk lirasının avroya karşı değer kaybetmesiyle ilaç avrosu ile gerçek kur arasında açılan fark.', ex: 'Fark büyüyünce bazı ilaçları getirmek firma için zarar olur.' },
  { t: 'Geri ödeme', ic: '🧾', d: 'Bir ilacın parasının SGK tarafından karşılanması. Listeye girmeyen ilacı hasta kendi cebinden öder.', ex: 'Yeni onaylanan bir ilaç geri ödeme listesine girene kadar çok pahalı kalabilir.' },
  { t: 'İlaç Takip Sistemi (İTS)', ic: '🔳', d: 'Her ilaç kutusunu karekodla fabrikadan hastaya kadar izleyen sistem.', ex: 'Hangi depoda kaç kutu olduğu İTS verisinden görülebilir.' },
  { t: 'Kotalı dağıtım', ic: '🚚', d: 'Ecza deposunun bir ilacı eczanelere talebin altında, sınırlı sayıda vermesi.', ex: 'Eczaneye günde 2 kutu verilir, 10 hasta bekler.' },
  { t: 'Yurt dışı ilaç temini', ic: '✈️', d: 'Türkiye\'de bulunmayan ilacın, SGK–TEB protokolüyle yurt dışından hasta adına getirilmesi.', ex: 'Hasta reçetesiyle başvurur; ilaç günler-haftalar sonra gelir.' },
  { t: 'Küresel tedarik zinciri', ic: '🔗', d: 'Hammaddeden üretime, depolamadan dağıtıma kadar ülkeler arası üretim ve ticaret ağı.', ex: 'Bir ülkedeki fabrika kapanırsa dünyanın öbür ucunda ilaç bulunmayabilir.' },
  { t: 'Dışa bağımlılık', ic: '🧭', d: 'Bir ülkenin ihtiyaç duyduğu ürünü ya da hammaddeyi kendisi yeterince üretemeyip başka ülkelerden alması.', ex: 'Etken maddeyi ithal eden yerli üretici de krizlere karşı kırılgandır.' }
];

/* Giriş ve işlem hükümleri için fiiller */
window.GL_VERBS = ['…altını çizerek,', '…vurgulayarak,', '…belirterek,', '…üzüntüyle belirterek,', '…endişeyle not ederek,', '…göz önünde bulundurarak,', '…kabul ederek,', '…hatırlatarak,', '…kurulmasını,', '…geliştirilmesini,', '…sağlanmasını,', '…düzenlenmesini,', '…desteklenmesini,', '…teşvik edilmesini,', '…oluşturulmasını,', '…yaygınlaştırılmasını,'];

/* Lego: Türkçe işlem hükmü sırası → KİM + NEDEN + NASIL + NE */
window.GL_LEGO = {
  order: ['kim', 'neden', 'nasil', 'ne'],
  labels: { kim: 'KİM?', neden: 'NEDEN?', nasil: 'NASIL / NE ZAMAN?', ne: 'NE?' },
  end: ',',
  kim: ['T.C. Sağlık Bakanlığı tarafından', 'TİTCK tarafından', 'SGK tarafından', 'Sanayi ve Teknoloji Bakanlığı tarafından', 'Türk Eczacıları Birliği tarafından', 'TÜBİTAK tarafından'],
  neden: ['tedavi sürekliliğini korumak amacıyla', 'dışa bağımlılığı azaltmak amacıyla', 'kıt ilaçların adil dağıtılması amacıyla', 'kamu bütçesini korumak amacıyla', 'hastaları önceden bilgilendirmek amacıyla', 'yeni ilaçlara erişimi hızlandırmak amacıyla'],
  nasil: ['İlaç Takip Sistemi verileri kullanılarak', '2028 yılına kadar', 'yıllık raporlarla', 'üç ayda bir güncellenerek', 'e-Nabız üzerinden', 'sektörle ortak bir komisyonda'],
  ne: ['kritik ilaçlar için erken uyarı sisteminin kurulmasını', 'hayati ilaçlar için asgari stok zorunluluğu getirilmesini', 'etken madde üretimine teşvik verilmesini', 'kıt ilaçlarda eczaneler arası paylaşım ağı oluşturulmasını', 'bulunamayan ilaçların listesinin herkese açık yayımlanmasını', 'eşdeğer ilaçların ruhsat sürecinin hızlandırılmasını']
};

/* Kayıp Kutu — sorumluluk sıralaması (video ile aynı karakterler) */
window.NB_KUTU = [
  '🏢 Selim Bey — ithalatçı firma müdürü: zarar edince ilacı getirmeyi durdurdu, TİTCK\'ya geç bildirdi',
  '📊 Nilgün Hanım — fiyat komisyonu uzmanı: fiyat güncelleme başvurusunu bir sonraki yıla bıraktı',
  '🚚 Kemal Bey — ecza deposu sahibi: zam beklentisiyle 200 kutuyu bekletti, kota uyguladı',
  '💊 Zeynep Hanım — eczacı: son kutuyu sormadan ilk gelen tanıdığına verdi',
  '🩺 Dr. Arda — çocuk nörologu: aileye yurt dışından ilaç temini yolunu anlatmadı',
  '📱 Tuncay Bey — başka bir hastanın babası: paniğe kapılıp 6 aylık stok topladı'
];

/* 4 çatışma (uzman grupları) — tahta ve chair paneli buradan okur */
window.NB_CONFLICTS = [
  { L: 'A', c: '#2ee6b8', t: 'Ucuz ilaç mı, var olan ilaç mı?', a: 'Düşük fiyat, korunan bütçe', b: 'Rafta bulunan ilaç', q: 'Fiyat artarsa farkı kim ödemeli?' },
  { L: 'B', c: '#5ab8ff', t: 'Yerli üretim: bugün mü, yarın mı?', a: 'Hemen ithal et', b: 'Kendin üret', q: 'Hangi ilaçlar önce yerli olmalı?' },
  { L: 'C', c: '#ffd35a', t: 'Raftaki kutu: dağıtım ve şeffaflık', a: 'Ticari sır, serbest piyasa', b: 'Kamunun bilme hakkı', q: 'Kıt bir ilaç en adil nasıl paylaştırılır?' },
  { L: 'D', c: '#ff5a6e', t: 'Yeni ilaçlar: yenilik mi, bütçe mi?', a: 'En yeni tedavi herkese', b: 'Sürdürülebilir bütçe', q: 'Geri ödeme kararı nasıl hızlanır ama bütçe batmaz?' }
];
