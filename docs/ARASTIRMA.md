# Araştırma ve tasarım kararları

## Referanslar

- [X üzerindeki Pascal Editor gündem özeti](https://x.com/i/trending/2035719606460194946) tarayıcı tabanlı bir editöre işaret etti. Teknik ayrıntılar için [Pascal Editor kaynak deposu](https://github.com/pascalorg/editor) incelendi. Yerel çalışma ve aynı veriden farklı görünümler üretme yaklaşımı örnek alındı. Son 30 güne yönelik ayrı X aramasında doğrulanabilen ilgili bir paylaşım bulunamadı.
- [IKEA Kreativ başlangıç rehberi](https://www.ikea.com/us/en/customer-service/knowledge/articles/982f84a7-5941-45a8-a34a-1727c57dcc7f.html) ölçüyle başlama ve hazır odayı deneme akışlarını sunuyor. Forniture 3D örnek evi doğrudan açıyor. Yeni proje bir adımda oda sayısı ve ölçüleriyle başlıyor.
- [RoomSketcher çizim rehberi](https://help.roomsketcher.com/hc/en-us/articles/208845045-How-Do-I-Draw-My-First-Floor-Plan) ve [2B/3B plan akışı](https://www.roomsketcher.com/features/draw-floor-plans/) elle çizim, kesin ölçü, duvara hizalama, sürükleme ve aynı planı iki görünümde değerlendirme kararlarına yön verdi.

## Teknik seçimler

[Three.js](https://github.com/mrdoob/three.js) ile yerel parametrik modeller üretiliyor. Ürün kataloğundaki resimler de bu modellerin görüntüleridir. Haricî marka kataloğu veya kullanıcı projesi gerektirmez. Proje geometrisi ve arayüz bu uygulama için yazıldı. Pascal Editor’in kodu veya sunucusu uygulamaya dahil edilmedi.

[Three.js becerileri](https://github.com/CloudAI-X/threejs-skills/tree/9dd1234) içinden etkileşim, ışık ve performans rehberleri MIT lisanslarıyla `.agents/skills` altına alındı. [UI UX Pro Max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) rehberinin okunabilirlik, tutarlı ikonlar, aralıklar ve dokunmatik kullanım önerileri değerlendirildi.

## Deneme senaryoları

Bağımsız değerlendirme ajanları fare, klavye ve Chrome dokunmatik emülasyonu ile çalıştı. Tek dokunmanın açılan özellikler panelinde ikinci bir eyleme dönüşmesi, geçersiz ölçüyle işlemin tamamlanması, üst üste binen etiketler ve dekor yüksekliği bu turlarda düzeltildi. Otomatik testler içinde silme, geri alma, içe aktarma, girintili çizim, temas ve telefon etkileşimlerine ait kontroller bulunur. Test puanları ajan değerlendirmesidir. Gerçek kullanıcı araştırması yapılmadı.

## Ürün çeşitleri ve yüzeyler

[İstikbal’in popüler ürünler sayfası](https://www.istikbal.com.tr/populer-urunler?brand=26&category=2) ve [IKEA modüler kanepeleri](https://www.ikea.com.tr/kategori/moduler-kanepeler) köşeli, ikili, üçlü ve modüler oturma seçeneklerinin belirlenmesine yardımcı oldu. [Kelebek şifonyer ve komodinleri](https://www.kelebek.com/sifonyer?sayfa=1) yatak odası depolama seçenekleri için incelendi. Seçim, mağaza kategorileri ile öne çıkarılan ürün türlerine dayanır. Ülke çapında doğrulanmış bir satış sıralaması kullanılmadı. Uygulamadaki modellerin geometri ve görselleri Forniture 3D içinde üretilir.

Laminat tonlarını seçerken [AGT’nin parke renkleri rehberindeki](https://www.agt.com.tr/trend-onerileri/en-cok-tercih-edilen-laminat-parke-renkleri) beyaz meşe, gri meşe ve açık cevizden yararlanıldı. Taş ve fayans seçeneklerinde [VitrA Cardostone](https://www.vitra.com.tr/v/cardostone) koleksiyonunun bej, beyaz, gri ve antrasit tonları örnek alındı. Doku ve RGB değerleri uygulama için hazırlanmış görsel örneklerdir. Gerçek ürün seçiminde malzeme numunesi ve mekân ışığı ayrıca değerlendirilmelidir.

Yarıçap, çap ve yükseklik santimetreyle girilir. Takımlar bütün olarak ölçeklenir. Dış sınır, nominal modelin tüm köşelerine 24 yönden çizilen destek doğrularından hesaplanır. Tabla, ayak ve sandalye kaplamaları aynı geometriyi kullanır. Çalışma alanı ise model kimliğini korur ve geçersiz bir bırakma işleminde kaydı silmez.
