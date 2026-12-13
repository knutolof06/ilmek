# İlmek — Aktif State

**Başlangıç:** 2026-12-13
**Durum:** yayında

## Fikir
Mektubu 16 geleneksel Anadolu motifiyle kilime dokuyan, kilimin fotoğrafından geri okuyan
tek dosyalık web uygulaması. Sunucu yok, bağımlılık yok.

## Karar Geçmişi
- 2026-12-13: Kullanıcı içerik ve geliştirme kararlarını tamamen devretti ("geliştirmesi sana kalmış").
- 2026-12-13: Bağımlılıksız ES modülleri + `node --test` + küçük derleyici (`derle.mjs`) -> `dist/ilmek.html`.
- 2026-12-13: Motif = 4 bit. Renk veri TAŞIMAZ (estetik serbest, gri tonda da okunur).
- 2026-12-13: Dokuma yönü aşağıdan yukarı, satırlar gidiş-dönüş (gerçek tezgâh gibi).
- 2026-12-13: Her kilimde bir bilinçli kusur var; Reed-Solomon onarır, okuyucu yerini gösterir.
- 2026-12-13: Mühürlü mektup: PBKDF2 + AES-GCM, her bitirişte yeni tuz. Önizleme asla gerçek şifreli veri göstermez.

- 2026-12-13: Review (sonnet + haiku): 8000 simge sınırı, mühürleme yarışı, kamera sızıntısı, kısa söz, gizlenen bitir düğmesi düzeltildi. Google Fonts isteği bilerek bırakıldı (README'de yazılı).
- 2026-12-13: Artifact: https://claude.ai/artifact/KT6B3cK2wmVyjdWsL5fyey (slug 956905a1-3378-45bd-bd74-b93c989a2a8a, downloads yeteneği). Yeniden yayımlarken dist/ilmek.html -> index.html.

- 2026-12-13: GitHub: https://github.com/knutolof06/ilmek (herkese açık). Pages: https://knutolof06.github.io/ilmek/ ; master push -> test -> derle -> yayın.

## Bağlam Pinleri
- `src/cekirdek/` — sıkıştırma, hata düzeltme, mühür, paketleme
- `src/kilim/` — motifler, yerleşim, çizim
- `src/okuyucu/` — fotoğraftan köşe bulma ve okuma
- `src/sahne/` — WebGL perde, ses

## Sonraki Adım
İlk sürüm bitti: 76 test geçiyor, `dist/ilmek.html` derlendi, özel artifact olarak yayımlandı. Yeni iş kullanıcının isteğine bağlı.

## Açık Sorular / Bekleyen Onaylar
- [x] Klasör git deposu değil; depo açılsın mı? Evet (2026-12-13), yerel depo açıldı, uzak depo yok.
