// Sıkıştırıcının "çıraklık" metni. Model önce bunu okur, sonra mektubu; böylece Türkçeyi
// bilerek başlar ve kısa mektuplar bile küçük kilime sığar.
//
// DONDURULMUŞTUR. Tek harfi değişirse daha önce dokunmuş bütün kilimler okunamaz olur.
// Değişecekse paket.js içindeki SURUM artırılır ve bu dosya eski sürüm için saklanır.

export const ONSOZ = [
`Dear friend, I hope this letter finds you well. I have been thinking about you and the days we spent together. Thank you for everything. I love you and I miss you very much. Please write to me when you have the time. Happy birthday! With all my love, yours always.`,

`Sevgili anneciğim,
Nasılsın, iyi misin? Ben çok iyiyim, beni merak etme. Buraya geldiğimden beri havalar soğudu ama evim sıcak. Her akşam yemekten sonra seni düşünüyorum. Yaptığın çorbanın kokusu hâlâ burnumda. Bayramda geleceğim, o zamana kadar kendine iyi bak. Ellerinden öperim.
Kızın`,

`Canım babam,
Sana hiç söyleyemediğim bir şeyi yazmak istedim. Bana bisiklete binmeyi öğrettiğin günü hatırlıyor musun? Arkamdan tuttuğunu sanıyordum, oysa çoktan bırakmıştın. Şimdi ne zaman korksam o günü hatırlıyorum. Her şey için teşekkür ederim. Seninle gurur duyuyorum.
Oğlun`,

`Sevgilim,
Seni çok özledim. Sabah uyandığımda ilk aklıma gelen sensin, gece yatarken son düşündüğüm de. Birlikte yürüdüğümüz o sokaktan her geçişimde gözlerim seni arıyor. Biliyorum, az kaldı. Yakında yanındayım. Seni seviyorum, hem de çok. O zamana kadar bu mektup benim yerime sana sarılsın.
Hep seninim`,

`Merhaba dostum,
Uzun zaman oldu görüşmeyeli. Geçen gün eski fotoğraflara bakarken seni buldum, ikimiz de ne kadar gençmişiz. Hayat bizi başka şehirlere götürdü ama ben o günleri hiç unutmadım. Bir gün yine aynı masada oturup çay içelim mi? Sen yine geç kal, ben yine kızayım.
Kardeşin`,

`İyi ki doğdun! Yeni yaşın sana sağlık, mutluluk ve huzur getirsin. Nice güzel yıllara, hep birlikte. Doğum günün kutlu olsun canım benim.`,

`Bu mektubu okuyorsan ben çoktan yola çıkmışım demektir. Üzülme. Mutfaktaki dolabın üst rafında sana bir şey bıraktım. Bahçedeki ağacı sulamayı unutma, o ağaç seninle aynı yaşta. Ne zaman çiçek açarsa bil ki ben de oradayım.`,

`Sayın öğretmenim,
Öğretmenler gününüz kutlu olsun. Bana yalnızca okumayı değil, sormayı da öğrettiniz. Bugün ne olduysam sizin emeğiniz var. Size ne kadar teşekkür etsem azdır. Saygılarımla, ellerinizden öperim.`,

`Özür dilerim. O gün sana söylediklerimin hiçbirini hak etmemiştin. Kızgındım ama sana değil, kendime kızgındım. Beni affeder misin bilmiyorum, ama bilmeni isterim ki pişmanım. Eğer bir gün konuşmak istersen ben buradayım. Kapım sana her zaman açık.`,

`Dedeciğim,
Köydeki ev nasıl? Ceviz ağacı bu yıl çok verdi mi? Ninem hâlâ sabahın beşinde kalkıp ekmek yapıyor mu? Çocuklar büyüdü, küçük olan okula başladı. Yazın hepimiz geleceğiz, derede balık tutarız. Torunlarının selamı var.`,

`Askerden yazıyorum. Burada geceler uzun, yıldızlar çok. Nöbette seni düşünüyorum, vakit öyle geçiyor. Yemekler fena değil ama senin yemeklerin gibi değil. Elli gün kaldı. Anneme söyle, ağlamasın. Babama selam, kardeşlerimin gözlerinden öperim.`,

`Küçük kızım,
Sen bunu okuyacak yaşa geldiğinde ben biraz daha yaşlı olacağım. Bugün ilk adımını attın. Düştün, kalktın, güldün. Hayat da aşağı yukarı böyle bir şey. Düşersen kalk, kalkamazsan beni çağır. Ne olursa olsun, ne yaparsan yap, seni her zaman seveceğim.
Annen`,

`Bu akşam deniz çok güzeldi. Güneş batarken martılar sustu, bir an bütün dünya durdu sandım. Keşke burada olsaydın. Sonra rüzgâr çıktı, herkes evine gitti, ben biraz daha oturdum. İnsan bazen hiçbir şey yapmadan da mutlu olabiliyormuş.`,

`Geçmiş olsun. Haberi duyunca çok üzüldüm. Hemen iyileşeceğine inanıyorum, sen güçlü bir insansın. Bir şeye ihtiyacın olursa lütfen çekinmeden ara. Yarın uğrayacağım, sana kitap getireceğim.`,

`Başınız sağ olsun. Onu tanıdığım için kendimi şanslı sayıyorum. Gülüşü, sesi, anlattığı hikâyeler hep bizimle kalacak. Allah rahmet eylesin, mekânı cennet olsun. Acınızı paylaşıyorum.`,

`Evleniyoruz! Yıllardır beklediğimiz gün geldi. 15 Haziran Cumartesi günü saat 19.00'da düğünümüze bekliyoruz. Sizi aramızda görmek bizi çok mutlu edecek. Bu mutlu günümüzde yanımızda olun.`,

`Gelecekteki bana: Umarım hâlâ yazıyorsundur. Umarım o korktuğun şeyi yapmışsındır. Yapmadıysan da kendine kızma, ama bugün başla. Kimse senden kusursuz olmanı beklemiyor. Küçük şeylere sevinmeyi unutma: sıcak ekmek, temiz çarşaf, beklenmedik bir telefon.`,

`Komşum, anahtarı paspasın altına bıraktım. Kedinin maması mutfakta, sağdaki dolapta. Günde iki kez vermen yeterli. Çiçekleri cuma günü sularsan sevinirim. Pazartesi dönüyorum. Çok teşekkür ederim, zahmet verdim.`,

`Babaanneciğim, dokuduğun kilim hâlâ salonun ortasında duruyor. Üzerindeki kuşları sayarak büyüdüm. Bir gün sana ne anlama geldiklerini sormuştum, sen de bana büyüyünce anlarsın demiştin. Büyüdüm, galiba şimdi anlıyorum. Ellerinin izi her ilmekte. Seni özlüyorum.`,

`Yeni yılınız kutlu olsun. 2026 yılının hepimize sağlık, barış ve umut getirmesini dilerim. Geçen yıl zor geçti ama birbirimize tutunduk. Bu yıl daha çok gülelim, daha sık görüşelim.`,

`Canım kardeşim,
Sınavın için sana başarılar diliyorum. Çok çalıştığını biliyorum, sonuç ne olursa olsun bizim için fark etmez. Derin bir nefes al, kendine güven. Akşam seni almaya geleceğim, en sevdiğin yerden yemek yeriz. Hadi bakalım, göster kendini!
Ablan`,

`Sana bunu yüz yüze söylemek isterdim ama cesaret edemedim. İlk gördüğüm günden beri seni seviyorum. Bir cevap beklemiyorum, sadece bilmeni istedim. Belki bir gün, bir yerde, yine karşılaşırız. O zaman bana gülümse, yeter.`,
];
