# İlmek

Mektubunu kilime dokuyan tezgâh. Yazdığın metin 16 geleneksel Anadolu motifine dönüşür;
kilimin fotoğrafını alan kişi mektubu ondan geri okur. Sunucu yok, hesap yok, bağımlılık yok:
mesajı taşıyan kilimin kendisidir.

## Açmak

Herkese açık sayfa: https://knutolof06.github.io/ilmek/ (telefonda kamerayla okuma burada çalışır)

`dist/ilmek.html` dosyasına çift tıkla. Geliştirirken ya da kamerayla okurken:

```powershell
npm run ac
```

Sonra http://localhost:4173

## Neler yapar

- **Dokur:** Yazdıkça kilim tezgâhta alttan yukarı, satır satır dolar. Beş yörenin renk düzeni var.
- **Okur:** Eğik, loş, dalgalı, lekeli, siyah beyaz, dönük ya da aynalı fotoğraftan okur.
- **Dayanır:** Kilimi yak, çay dök, güveye yedir; mektubun ne zaman koptuğunu canlı gör.
- **Mühürler:** İstersen mektubu yalnız sözü bilen açar.
- **Çalar:** Her kilim kendi ezgisidir: 9/8'lik ölçü, 53 komalı makam dizileri.
- **Elle dokutur:** Desen kâğıdı, kilimi ya da kanaviçeyi gerçekten işlemek için kareli çizelge verir.

## Nasıl çalışır

| Adım | Dosya |
|---|---|
| Türkçe bilen bağlam karıştırmalı sıkıştırma (~2,8 bit/harf) | `src/cekirdek/sikistir.js` |
| PBKDF2 + AES-256-GCM mühür | `src/cekirdek/muhur.js` |
| Reed-Solomon onarım payı, bilinçli kusur | `src/cekirdek/rs.js`, `paket.js` |
| Motifler, yerleşim, boyalar, çizim | `src/kilim/` |
| Çerçeve bulma, kıvrım ölçümü, motif tanıma | `src/okuyucu/` |
| WebGL2 tezgâh ve kumaş, ses | `src/sahne/` |

Renk veri taşımaz; yalnız motifin biçimi taşır. Siyah beyaz çıktının da okunması bu yüzdendir.

## Dokunulmaması gereken yerler

Bugün dokunan kilim yıllar sonra da okunabilsin diye şunlar dondurulmuştur: `onsoz.js` metni,
`sikistir.js` karakter tablosu ve model sabitleri, motiflerin sırası, `BOYLAR` listesi ve `paket.js`
düzeni. Değişmesi gerekirse `SURUM` artırılır, eskisi okuma için saklanır.
`test/sikistir.test.js` içindeki "donmuş biçim" testi bunu bekler.

## Komutlar

```powershell
npm test
```

```powershell
npm run derle
```

`master`a gönderilen her değişiklik, testler geçerse kendiliğinden yayımlanır (`.github/workflows/yayin.yml`).

## Sınırlar

- En büyük kilim yaklaşık 1000 harf alır.
- Çok büyük kilimler (800+ motif) hem bulanık hem karanlık fotoğrafta okunamayabilir.
- Sayfa yazı tiplerini Google Fonts'tan ister (mektup içeriği gitmez); bağlantı yoksa sistem yazı tipi kullanılır.
- Mührün gücü sözün gücü kadardır. Kilimin resmini alan biri kısa sözleri çevrimdışı deneyebilir; birkaç sözcük seç.
- Motiflerin anlamı yöreden yöreye değişir; burada yaygın anlatılan karşılıkları kullanıldı.
