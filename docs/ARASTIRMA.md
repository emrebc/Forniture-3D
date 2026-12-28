# Araştırma ve tasarım kararları

## Referanslar

- [X üzerindeki Pascal Editor gündem özeti](https://x.com/i/trending/2035719606460194946) tarayıcı tabanlı bir editöre işaret etti. Teknik ayrıntılar için [Pascal Editor kaynak deposu](https://github.com/pascalorg/editor) incelendi. Yerel çalışma ve aynı veriden farklı görünümler üretme yaklaşımı örnek alındı. Son 30 güne yönelik ayrı X aramasında doğrulanabilen ilgili bir paylaşım bulunamadı.
- [IKEA Kreativ başlangıç rehberi](https://www.ikea.com/us/en/customer-service/knowledge/articles/982f84a7-5941-45a8-a34a-1727c57dcc7f.html) ölçüyle başlama ve hazır odayı deneme akışlarını sunuyor. Forma örnek evi doğrudan açıyor. Yeni proje bir adımda oda sayısı ve ölçüleriyle başlıyor.
- [RoomSketcher çizim rehberi](https://help.roomsketcher.com/hc/en-us/articles/208845045-How-Do-I-Draw-My-First-Floor-Plan) ve [2B/3B plan akışı](https://www.roomsketcher.com/features/draw-floor-plans/) elle çizim, kesin ölçü, duvara hizalama, sürükleme ve aynı planı iki görünümde değerlendirme kararlarına yön verdi.

## Teknik seçimler

[Three.js](https://github.com/mrdoob/three.js) ile yerel parametrik modeller üretiliyor. Ürün kataloğundaki resimler de bu modellerin görüntüleridir. Haricî marka kataloğu veya kullanıcı projesi gerektirmez. Proje geometrisi ve arayüz bu uygulama için yazıldı. Pascal Editor’in kodu veya sunucusu uygulamaya dahil edilmedi.

[Three.js becerileri](https://github.com/CloudAI-X/threejs-skills/tree/9dd1234) içinden etkileşim, ışık ve performans rehberleri MIT lisanslarıyla `.agents/skills` altına alındı. [UI UX Pro Max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) rehberinin okunabilirlik, tutarlı ikonlar, aralıklar ve dokunmatik kullanım önerileri değerlendirildi.

## Deneme senaryoları

Bağımsız değerlendirme ajanları fare, klavye ve Chrome dokunmatik emülasyonu ile çalıştı. Tek dokunmanın açılan özellikler panelinde ikinci bir eyleme dönüşmesi, geçersiz ölçüyle işlemin tamamlanması, üst üste binen etiketler ve dekor yüksekliği bu turlarda düzeltildi. Otomatik testler içinde silme, geri alma, içe aktarma, girintili çizim, temas ve telefon etkileşimlerine ait kontroller bulunur. Test puanları ajan değerlendirmesidir. Gerçek kullanıcı araştırması yapılmadı.
