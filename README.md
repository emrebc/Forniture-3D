# Forniture 3D

[Uygulamayı aç](https://forniture.emrebc.com/) · [Eşyalı 3+1 daireyi incele](https://forniture.emrebc.com/?plan=110&view=3d)

Kendi ölçülerinizle oda çizin, eşyalarınızı yerleştirin ve aynı evi 2B planda veya 3B olarak inceleyin. Arayüz Türkçe. Projeler tarayıcıda saklanır.

![Forniture 3D karşılama ekranı ve döndürülebilen örnek salon](docs/acilis.png)

## Çalıştırma

Node.js 22.12 veya üstü ve npm gerekir. Depo kökünde aşağıdaki komutları çalıştırın.

```sh
npm ci
npm start
```

Vite yerel sunucuyu başlatır ve tarayıcıyı açar. 3B görünüm için WebGL 2 gerekir. Üretim paketini oluşturmak için `npm run build`, önizlemek için `npm run preview` kullanın. `npm run portable` ile üretilen `dist/Forniture-3D.html` tek başına açılır ve internet gerektirmez. GitHub Actions başarılı olduğunda bu dosyayı Forniture 3D adlı çıktı paketinden indirebilirsiniz.

## Eşyalı 3+1 daire

**Proje aç → 110 m² · 3+1 daire** ile üzerinde çalışabileceğiniz yeni bir kopya açılır. Daire 11 × 10 m iç ölçüye sahiptir. Net alan hesabına duvar kalınlıkları dahil değildir. Sağdaki girişten başlayan ters L biçimli hol, yedi bölüme açılır. Üçüncü oda giyinme odası olarak düzenlenmiştir. Banyo ve küçük WC mobilyasızdır.

- Yerel uygulama adresinin sonuna `?plan=110&view=2d` veya `?plan=110&view=3d` eklediğinizde doğrudan aynı kayıtlı dairenin ilgili görünümü açılır. `npm run portable` ayrıca bu daireyle açılan `dist/Forniture-3D-110.html` dosyasını üretir.
- **Tüm ev → 3B Görünüm** ekranında sağ üstteki kesit düğmesiyle iç duvarları alçaltıp yükseltebilirsiniz. Kesit görünümünde ortak kapı açıklıkları korunur. Tek odada duvarlar normal yüksekliğinde görünür.
- **Yüzeyler** panelinde ahşap parke, laminat, balıksırtı, seramik veya taş seçebilirsiniz. Mutfak ve gardırop köşelerinde kapak sayısını sıfır yaparak kör köşe oluşturabilirsiniz. İki kolun kapak sayıları ayrı ayrı değiştirilebilir.
- **Dışa aktar** menüsü, ekrandaki görünümü PNG veya bütün daireyi düzenlenebilir JSON dosyası olarak kaydeder. Dosya içe aktarıldığında birden fazla oda varsa tam kat planı açılır.

![110 metrekarelik eşyalı dairenin kesit görünümü](docs/daire.png)

## İlk plan

1. Karşılama sayfasında örnek salonu sürükleyerek döndürün. Klavyeyle yön tuşlarını kullanabilir, çift tıklayarak veya Home tuşuyla başlangıç açısına dönebilirsiniz. Demo tarayıcıya proje kaydetmez.
2. **Projeni oluştur** boş bir çizim alanı açar. Köşelere tıklayın veya uzunluğu yazıp yön seçin. **Odayı kapat** ile çizimi tamamlayın. Dört köşeli bir çizimden doğrudan **Kapı ekle** ya da **Oda ekle** de seçebilirsiniz.
   - Son çizgiyi silmek için araç çubuğundaki çöp kutusuna basın. Daha önce çizilmiş bir çizgiyi silmek için önce çizgiyi veya ölçüsünü seçin. **Delete** ve **Backspace** de aynı işi yapar. Sonraki duvarlar üst üste gelecekse kesikli görünür ve yeni bir çizgi çektiğinizde ucuna bağlanır. **Devamını sil** ile bu parçayı kaldırabilirsiniz.
   - Kapalı bir odada duvarı seçip **Duvarı sil** ile o noktadan yeniden çizime başlayın. **Geri al** çizgi ve kapı silme işlemlerini de geri getirir.
3. **Kapı ekle** ile duvarda istediğiniz yere dokunun. Kapıyı sürükleyebilir veya A köşesinden olan uzaklığı, genişliği ve yüksekliği santimetreyle girebilirsiniz. **Kapıyı yerleştir** ile onaylayın. Kapıya veya açılma yayına dokunun ya da **Kapıyı düzenle** listesinden odasıyla birlikte seçin. Tipi, ölçüleri veya konumu değiştirdikten sonra **Kapıyı güncelle** seçeneğine basın. Kaldırmak için **Kapıyı sil** seçeneğini kullanın. Komşu odadaki kapıyı düzenlerken başladığınız çizim korunur.
4. **Oda ekle** ile mevcut planda yeni bir çizime başlayın. İlk köşeyi eski bir köşeye veya duvara yaklaştırınca hizalanır. Alt tuşu bu hizalamayı geçici olarak kapatır. Dikdörtgen ve L oda seçenekleri sağdaki boş alandan başlar. **Odayı iptal et** yalnızca eklemekte olduğunuz odayı kaldırır. Önceki odalara isimlerinden veya oda listesinden dönebilirsiniz.
5. **Projeyi oluştur** ile yerleşime geçin. Yeni bir oda için **Oda ekle** düğmesini kullanın. Mevcut bir odayı değiştirmek için **Odalar** listesinden odayı seçip **Odayı düzenle** düğmesine basın. **Tüm ev** seçiliyken tek bir odaya ait düzenleme araçları gizlenir. **Odalar → Odaları planda taşı** ile konumları düzenleyin. Kesin yerleşim için X ve Y değerlerini girin.
6. **Mobilya** bölümünde bir ürün ailesini seçin. Ürün kartına tıklayıp ölçüleri değiştirin. Dolaplarda kapak sayısını, mutfakta tezgâh rengini seçebilirsiniz. **Yerleştir** ile onaylayın. Kartları doğrudan sürükleyebilirsiniz. Telefonda **Planda taşı** ile konumu ayarlayın, ardından onay işaretine dokunun. Yeşil çizgiler geçerli yerleşimi, kırmızı çizgiler temas veya taşmayı gösterir. Geçersiz konum kaydedilmez.
7. Oda seçicisinden **Tüm ev** görünümüne geçin. Boş alanda sürüklemek 3B’de kamerayı döndürür, 2B’de planı kaydırır. Eşyayı taşımak için tekrar eşyanın kendisinden tutun. Pusula tam üstten görünümü açar, yanındaki oklar 45 derecelik dönüş sağlar.

## Mobilya ve yüzeyler

**Mobilya** panelinde 17 ürün ailesi bulunur. Arama, yapısal elemanlarla birlikte 64 farklı ürünü tarar. Ürün önizlemesini sürükleyerek şekli inceleyebilirsiniz. **Renk ve doku** sekmesinde bir parça seçip renk örneklerinden, renk seçiciden veya HEX koduyla rengini belirleyin.

- **Yemek masası** altında kare, dikdörtgen, yumurta, oval, yuvarlatılmış ve yuvarlak takımlar var. Masa ile dört veya altı sandalye aynı öğe olarak ölçeklenir, döner ve taşınır. Tabla malzemelerinde meşe, ceviz, porselen ve traverten, ayaklarda meşe, ceviz ve metal seçilebilir.
- **Üçlü kanepe ve L koltuk** modellerinde iki kare yastığın rengini birlikte, dikdörtgen yastığın rengini ayrı seçin. İki yastıklı kanepelerde sol ve sağ yastığı ayrı renklendirebilirsiniz.
- **Lambader** modellerinde şapka, gövde ve kaideyi ayrı renklendirebilirsiniz. Şapka kenarı, şapka rengini izler.
- **Bilgisayarlı masa** üzerinde monitör, klavye ve fare bulunur. **Masa tablası** ve **Ayaklar** için ayrı renkler seçebilirsiniz.
- **Mutfak tezgâhı ve ada** için **Tezgâh üstü** ve **Dolaplar** renklerini ayrı ayrı seçebilirsiniz. Dolap rengini değiştirdiğinizde gövde ve kapaklar birlikte güncellenir. Kapak sayısını **Ölçü ve konum** bölümünden ayarlayabilirsiniz.
- **Ölçü ve konum** altında yuvarlak ürünlerde yarıçap veya çap girin. Örneğin 55 cm yarıçap, 110 cm çapa karşılık gelir. Masa için girilen ölçü tablaya aittir. Panel ayrıca sandalyeler dahil toplam genişliği gösterir. Önceki sürümde elips yapılmış modellerin genişlik ve derinliği korunur.
- **Kenara al** ile mobilyayı 2B ve 3B görünümde planın yanında bekletebilirsiniz. İsterseniz eşyayı planı çevreleyen dikdörtgenin en az 2 cm dışına sürükleyin. Duvarı kısmen geçen eşya kırmızı kalır. Plan dışındaki eşyalar oda değiştirdiğinizde de görünür. Geri sürükleyin veya **Odaya al** ile önerilen konumu onaylayın. **Eşya listesi → Plan dışında** bölümünde listelenirler. Proje dosyasında saklanır, PNG çıktısına ve odanın eşya sayısına girmezler.
- **Çalışma alanı** eşyaları sağ alttaki kutuda saklar. Özelliklerdeki kutu simgesine basın veya eşyayı kutuya sürükleyin. Diğer odaya geçip kutuyu açın. Kartı seçin ya da görselini planda istediğiniz yere sürükleyin. Vazgeçerseniz veya yerleşim geçersizse kart kutuda kalır. Kayıt ve JSON dosyası bu alanı da içerir.
- **Yapı → Balkon kapısı** ile sürgülü kapı eklenir. İlk çizimde **Kapı ekle → Kapı tipi** seçicisi de kullanılabilir. Balkon kapısı dış duvara yerleşir, başka bir oda veya ortak geçiş açmaz.
- **Yüzeyler** altında her kaplama için sekiz hazır renk ile özel renk girişi vardır. Panelde seçili odayı veya **Tüm ev** seçimini kontrol edin. **Tüm ev** görünümünde kaplama, renk ve sıfırlama işlemleri bütün odalara uygulanır. Sadece zemin rengini değiştirirseniz odaların mevcut kaplamaları korunur. Her değişikliği tek adımda geri alabilirsiniz.

![Mutfakta yuvarlak masa ve yarıçap girişi](docs/yaricap.png)

![Aynı planda bitişik oda çizimi ve kapı yerleştirme](docs/plan.png)

![Ölçülü salon ve mobilya kataloğu](docs/salon.png)

## Salonda kiriş, girinti ve çıkıntı

**Odalar** listesinden bir oda seçtikten sonra **Odayı düzenle** ile duvarları metre veya santimetre cinsinden düzenleyebilirsiniz. İlk çizimde bir duvara dokunarak girinti veya çıkıntı ekleyebilirsiniz.

Odayı oluşturduktan sonra **Yapı → Kiriş ve duvar detayı** bölümünü açın. Plandaki duvar numarasına dokunun veya listeden duvarı seçin. A köşesinden uzaklığı, uzunluğu ve derinliği girin. **Tüm duvar** seçili duvarın tamamını kullanır.

- **Tavan kirişi** için tavandan sarkmayı girin. Örneğin 270 cm’lik bir odada 40 cm sarkma, kirişin altında 230 cm boşluk bırakır. Altındaki 229,9 cm yüksekliğinde bir gardırop sığar. 230 cm’lik gardırop kirişe değeceği için kaydedilemez. Kiriş taban alanını değiştirmez.
- **Duvar çıkıntısı** oda içine doğru uzanır ve kullanılabilir alanı azaltır. **Duvar girintisi** dışa doğru bir niş açarak alanı artırır. İkisi de zeminden tavana uzanır. Önizlemede yeni alanı ve diğer odalarla olası çakışmaları kontrol edin.
- **Serbest kiriş** kartını kullanarak duvardan bağımsız kiriş yerleştirebilirsiniz. Kirişe veya **Eşya listesi** bölümündeki adına dokunarak ölçülerini değiştirebilirsiniz.

![Numaralı duvarlar, kiriş kesiti ve net yükseklik](docs/kiris.png)

## Kayıt ve paylaşım

Karşılama sayfasında **Proje aç** ile kayıtlı planı, JSON dosyasını veya örnek evi açın. Kayıtlı plan son seçilen oda ve 2B ya da 3B görünümle açılır. Editörde sol üstteki Forniture 3D logosu karşılama sayfasına döner. **Dışa aktar → Proje dosyası** onaylanmış yerleşimleri JSON olarak kaydeder. **Dosyadan aç** ile aynı dosyayı farklı bir cihaza aktarmak mümkündür. PNG çıktısı o andaki kamera açısını, ölçüleri ve onaylanan eşyaları içerir.

Kayıtlar tarayıcı ve adres bazındadır. Tarayıcı verileri silindiğinde, özel oturum kapandığında veya tek dosya taşındığında yerel kayıtlar kaybolabilir. Önemli projeleri JSON olarak yedekleyin. Bir sunucu hesabı veya bulut eşitlemesi yoktur.

## Kısayollar

| Tuş | İşlev |
| --- | --- |
| V, H, O, M | Seç, kaydır, görünümü döndür, mesafe ölç |
| Alt (Option) | Sürüklerken eşya tutturmayı geçici olarak kapat |
| F | Plana sığdır |
| R, Shift + R | Seçili eşyayı 45° sağa veya sola döndür |
| Oklar, Shift + oklar | 1 cm veya 10 cm taşı |
| Ctrl veya ⌘ + Z | Geri al |
| Ctrl veya ⌘ + Shift + Z | Yinele |
| Ctrl veya ⌘ + D | Kopyala |
| Ctrl veya ⌘ + S | Projeyi indir |
| Delete, Esc | Seçili eşyayı sil, işlemi iptal et |

## Eşyaları boyutlandırma, döndürme ve hizalama

**Döndürmek için** 2B veya 3B görünümde eşyayı seçin. Fareyi köşedeki karenin hemen dışına getirin. Kavisli ok belirdiğinde sürükleyin. Merkez sabit kalır ve dönüş açısı planda görünür. Mıknatıs açıkken 45° katlarına 3° kala açı hizalanır. Alt (Option) hizalamayı geçici olarak kapatır. Shift ile 15° adımlarla döndürebilirsiniz. Esc devam eden dönüşü iptal eder. Kilitli eşyalar ve duvara bağlı öğeler serbestçe döndürülemez.

Bir eşyayı seçin. 2B ve 3B görünümde kenarındaki yuvarlak tutamaçla tek ölçüyü, köşedeki kareyle iki ölçüyü değiştirin. Karşı kenar veya köşe sabit kalır. Yuvarlak eşyalar ve kare masa takımları oranlarını korur. Sürükleme sırasında ölçüler 1 mm adımla değişir. 10 cm’den küçük ölçüleri sayısal alanlara girebilirsiniz. Duvara bağlı öğelerin ölçülerini de bu alanlardan değiştirin.

Kırmızı önizleme bıraktığınız yerde kalır. Ürünü tekrar tutup taşıyabilir veya küçültebilirsiniz. Taban yeşile döndüğünde onaylayın. **Vazgeç** ile kayıtlı yerleşime dönün. Taslaklar otomatik kayda ve görsel çıktıya girmez.

Alt araç çubuğundaki **mıknatıs** başlangıçta açıktır. 2B veya 3B görünümde bir eşyayı diğerine yaklaştırın. Yeşil çizgi birleşen kenarı, noktalar uçlarını gösterir. Kenar boyunca kaydırın veya uçlar hizalandığında bırakın. Eşyaların arasında 1 mm kalır. Eşyalar ayrı ayrı taşınabilir.

Serbest taşımak için mıknatısı kapatın veya sürüklerken **Alt (Option)** tuşunu basılı tutun. Sayısal konum girişleri ve ok tuşları tutturmadan etkilenmez. Duvara bağlı elemanlar kendi duvar hizalama kurallarını izler.

## Ölçüm ve çakışma

Planın iç ölçüleri santimetre, alanlar m² cinsindedir. X sağa, Y aşağı doğru büyür. Eşya konumu merkezden, yükseklik zeminden hesaplanır. Oda içleri kesişemez, ortak sınırlar kabul edilir. Tek katlı planda en çok 30 oda, odada 150 ve projede toplam 600 eşya bulunabilir.

Çarpışma denetimi döndürülmüş taban alanını ve düşey yüksekliği kullanır. L koltukta boş köşe, dairesel modellerde elips dikkate alınır. Yemek takımlarında masa ve sandalyelerin 3B modelini çevreleyen dış sınır hesaplanır. Takım içindeki boşluklar başka bir katıya ayrılmaz. Diğer modellerin kapladığı alan genel olarak dış ölçü kutusudur. Bu yüzden bir sandalyeyi masanın altına sürme gibi iç içe geçmeler sınırlandırılır. Zemindeki 5 cm ve daha ince halıların üstüne mobilya konabilir. Kapı kanadının açılma alanındaki engeller uyarı verir. Kapalı kanada fiilen temas eden katılar reddedilir.

Örnek daire için otomatik testler, kapılar açıkken 60 cm çapında bir diskin 5 cm aralıklı bir ızgarada eşiklere ve seçilen mobilyalara erişimini sınar. Bu kontrol erişilebilirlik veya mevzuat uygunluğu belgesi sağlamaz.

Kapılar ve pencereler duvara yerleşen modellerdir. Duvar kalınlıkları ve kesitler görselleştirme amaçlıdır. Mobilya ve oda ölçüleri planlama içindir. Uygulama statik hesap veya imalat çizimi üretmez.

## Geliştirme ve test

```sh
npm test
npm run e2e
npm run build
npm run portable
```

Yerel uçtan uca testler Chrome kullanır. Chrome bulunmuyorsa `npx playwright install chromium` ardından `CI=1 npm run e2e` çalıştırın. Test sunucusu 5182 portunu kullanır. Kataloğun küçük resimlerini yenilemek için `npm run dev -- --port 5182` çalışırken başka bir terminalde `npm run thumbnails` kullanın.

- `src/Welcome.tsx` ve `src/BlankProject.tsx` açılış ekranını ve boş proje akışını yönetir.
- `src/WallDetail.tsx` ve `src/wallMath.ts` ölçülü kiriş ve duvar düzenlemelerini içerir.
- `src/geometry.ts` oda sınırlarını, teması, boş konum aramasını ve duvar hizalamasını yönetir.
- `src/RoomEditor.tsx` ve `src/drawing.ts` duvar çizimi ve ölçü düzenlemeyi içerir.
- `src/catalog.ts`, `src/models.ts` ve `src/models/` ürün türlerini ve parametrik model üretimini içerir.
- `src/Workspace.tsx` etkileşimi, `src/studio.ts` iki görünümün ortak kamerasını yönetir.
- `src/validation.ts` içe aktarılan projeleri doğrular.

[Araştırma ve tasarım kararları](docs/ARASTIRMA.md) · [Üçüncü taraf lisansları](public/THIRD-PARTY-NOTICES.txt)
