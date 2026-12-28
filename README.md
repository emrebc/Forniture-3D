# Forma

Kendi ölçülerinizle oda çizin, eşyalarınızı yerleştirin ve aynı evi 2B planda veya 3B olarak inceleyin. Arayüz Türkçe. Projeler tarayıcıda saklanır.

![Forma’da ölçülü salon ve mobilya kataloğu](docs/salon.png)

## Çalıştırma

Node.js 22.12 veya üstü ve npm gerekir. Depo kökünde aşağıdaki komutları çalıştırın.

```sh
npm ci
npm start
```

Vite yerel sunucuyu başlatır ve tarayıcıyı açar. 3B görünüm için WebGL 2 gerekir. Üretim paketini oluşturmak için `npm run build`, önizlemek için `npm run preview` kullanın. `npm run portable` ile üretilen `dist/Forma.html` tek başına açılır ve internet gerektirmez. GitHub Actions başarılı olduğunda bu dosyayı Forma adlı çıktı paketinden indirebilirsiniz.

## İlk plan

1. **Yeni proje** ile oda sayısını seçin. Adları, genişlikleri ve derinlikleri santimetre cinsinden girin. Başlangıçta odalar yan yana dizilir.
2. **Odalar → Odayı çiz ve düzenle** ile dikdörtgen, L plan veya elle çizimi seçin. Çizerken duvar uzunluklarını metre ya da santimetreyle girebilirsiniz. Bir duvara tıklayıp köşeye uzaklığı, genişliği ve derinliği yazarak girinti veya çıkıntı açın.
3. **Odalar → Odaları planda taşı** ile odaları birbirine yaklaştırın. Kenarlar hizalanır. Alt tuşu otomatik hizalamayı geçici olarak kapatır. Kesin yerleşim için X ve Y değerlerini düzenleyin.
4. **Yapı** bölümünden kapı, pencere, kolon ve kiriş ekleyin. Duvara bağlı parçalar en yakın uygun duvara yaslanır. **Mobilya** bölümünde karta tıklayıp en, derinlik ve yüksekliği değiştirin. Dolaplarda kapak sayısını, mutfakta tezgâh rengini de seçebilirsiniz.
5. **Yerleştir** ile onaylayın. Bilgisayarda kartları sürükleyerek doğrudan yerleştirebilirsiniz. Telefonda **Planda taşı** ile paneli kapatıp konumu ayarlayın. Taşırken kırmızı görünüm temas veya taşma olduğunu belirtir. Geçersiz konum kaydedilmez.
6. Sol üstteki oda seçiciden **Tüm ev** görünümüne geçin. Boş alanda sürükleyerek döndürün. Pusula tam üstten görünümü, yanındaki oklar 45 derecelik dönüşleri sağlar. Göz simgesi duvarları gizler.

## Kayıt ve paylaşım

Proje adından önceki kayıtları açabilir, adları değiştirebilir ve örnek eve dönebilirsiniz. **Dışa aktar → Proje dosyası** onaylanmış yerleşimleri JSON olarak kaydeder. **Dosyadan aç** ile aynı dosyayı farklı bir cihaza aktarmak mümkündür. PNG çıktısı o andaki kamera açısını, ölçüleri ve onaylanan eşyaları içerir.

Kayıtlar tarayıcı ve adres bazındadır. Tarayıcı verileri silindiğinde, özel oturum kapandığında veya tek dosya taşındığında yerel kayıtlar kaybolabilir. Önemli projeleri JSON olarak yedekleyin. Bir sunucu hesabı veya bulut eşitlemesi yoktur.

## Kısayollar

| Tuş | İşlev |
| --- | --- |
| V, H, O, M | Seç, kaydır, görünümü döndür, mesafe ölç |
| F | Plana sığdır |
| R, Shift + R | Seçili eşyayı 45° sağa veya sola döndür |
| Oklar, Shift + oklar | 1 cm veya 10 cm taşı |
| Ctrl veya ⌘ + Z | Geri al |
| Ctrl veya ⌘ + Shift + Z | Yinele |
| Ctrl veya ⌘ + D | Kopyala |
| Ctrl veya ⌘ + S | Projeyi indir |
| Delete, Esc | Seçili eşyayı sil, işlemi iptal et |

## Ölçüm ve çakışma

Planın iç ölçüleri santimetre, alanlar m² cinsindedir. X sağa, Y aşağı doğru büyür. Eşya konumu merkezden, yükseklik zeminden hesaplanır. Oda içleri kesişemez, ortak sınırlar kabul edilir. Tek katlı planda en çok 30 oda, odada 150 ve projede toplam 600 eşya bulunabilir.

Çarpışma denetimi döndürülmüş taban alanını ve düşey yüksekliği kullanır. L koltukta boş köşe, dairesel modellerde elips dikkate alınır. Diğer modellerin kapladığı alan genel olarak dış ölçü kutusudur. Bu yüzden bir sandalyeyi masanın altına sürme gibi iç içe geçmeler sınırlandırılır. Zemindeki 5 cm ve daha ince halıların üstüne mobilya konabilir. Kapı kanadının açılma alanındaki engeller uyarı verir. Kapalı kanada fiilen temas eden katılar reddedilir.

Kapılar ve pencereler duvara yerleşen modellerdir. Duvar kalınlıkları ve kesitler görselleştirme amaçlıdır. Mobilya ve oda ölçüleri planlama içindir. Uygulama statik hesap veya imalat çizimi üretmez.

## Geliştirme ve test

```sh
npm test
npm run e2e
npm run build
npm run portable
```

Yerel uçtan uca testler Chrome kullanır. Chrome bulunmuyorsa `npx playwright install chromium` ardından `CI=1 npm run e2e` çalıştırın. Test sunucusu 5182 portunu kullanır. Kataloğun küçük resimlerini yenilemek için `npm run dev -- --port 5182` çalışırken başka bir terminalde `npm run thumbnails` kullanın.

- `src/geometry.ts` oda sınırlarını, teması, boş konum aramasını ve duvar hizalamasını yönetir.
- `src/RoomEditor.tsx` ve `src/drawing.ts` duvar çizimi ve ölçü düzenlemeyi içerir.
- `src/catalog.ts`, `src/models.ts` ve `src/models/` ürün türlerini ve parametrik model üretimini içerir.
- `src/Workspace.tsx` etkileşimi, `src/studio.ts` iki görünümün ortak kamerasını yönetir.
- `src/validation.ts` içe aktarılan projeleri doğrular.

[Araştırma ve tasarım kararları](docs/ARASTIRMA.md) · [Üçüncü taraf lisansları](public/THIRD-PARTY-NOTICES.txt)
