// Public product-reference images. Store-owned imagen_url values always take precedence.
// Phones and tablets use device-specific reference photos; laptop images use manufacturer CDNs.
const gsmarena = (slug) => 'https://fdn2.gsmarena.com/vv/bigpic/' + slug + '.jpg';

const images = {
  'apple|iphone17promax': gsmarena('apple-iphone-17-pro-max'),
  'apple|iphone17pro': gsmarena('apple-iphone-17-pro'),
  'apple|iphoneair': gsmarena('apple-iphone-air'),
  'apple|iphone17': gsmarena('apple-iphone-17'),
  'apple|iphone16': gsmarena('apple-iphone-16'),
  'apple|iphone16promax': gsmarena('apple-iphone-16-pro-max'),
  'apple|iphone15promax': gsmarena('apple-iphone-15-pro-max'),
  'apple|iphone14promax': gsmarena('apple-iphone-14-pro-max-'),
  'apple|iphone15': gsmarena('apple-iphone-15'),
  'apple|iphone13': gsmarena('apple-iphone-13'),
  'apple|iphone12': gsmarena('apple-iphone-12'),
  'samsung|galaxys26ultra': gsmarena('samsung-galaxy-s26-ultra'),
  'samsung|galaxys26': gsmarena('samsung-galaxy-s26'),
  'samsung|galaxyzflip7': gsmarena('samsung-galaxy-z-flip7'),
  'samsung|galaxya07': gsmarena('samsung-galaxy-a07'),
  'samsung|galaxya17': gsmarena('samsung-galaxy-a17'),
  'samsung|galaxys24ultra': gsmarena('samsung-galaxy-s24-ultra-5g-sm-s928-stylus'),
  'samsung|galaxys23': gsmarena('samsung-galaxy-s23-5g'),
  'samsung|galaxytaba11': gsmarena('samsung-galaxy-tab-a11'),
  'samsung|galaxytaba9': gsmarena('samsung-galaxy-tab-a9'),
  'samsung|galaxytabs10+': gsmarena('samsung-galaxy-tab-s10-plus'),
  'xiaomi|redminote14': 'https://i02.appmifile.com/mi-com-product/fly-birds/redmi-note-14/PC/amend-img3.webp',
  'xiaomi|redmi15c': gsmarena('xiaomi-redmi-15c'),
  'tecno|spark40': gsmarena('techno-spark-40-4g'),
  'infinix|hot60': gsmarena('infinix-hot60-5g'),
  'motorola|motog15': gsmarena('mototola-moto-g15'),
  'honor|x6c': gsmarena('honor-x6c'),
  'dell|latitude5400i7': 'https://i.dell.com/is/image/DellContent/content/dam/ss2/product-images/dell-client-products/notebooks/latitude-notebooks/14-5400/global-spi/ng/notebook-latitude-14-5400-nt-relsize-500-ng.psd?fmt=jpg',
  'lenovo|ideapad': 'https://p3-ofp.static.pub/ShareResource/na/subseries/hero/lenovo-ideapad-slim-3i-15inch-gen8-abyss-blue.png?height=584&width=584',
  'apple|macbookair2017': 'https://cdsassets.apple.com/live/7WUAS350/images/macbook-air/macbook-air-2017-device.jpg'
};

function normalize(value) {
  return String(value || '').toLowerCase().replace(/[^a-z0-9+]/g, '');
}

function productImageFor(product) {
  const saved = product?.image_url || product?.imagen_url;
  const brand = normalize(product?.brand ?? product?.marca);
  const model = normalize(product?.model ?? product?.modelo);
  const type = normalize(product?.type ?? product?.tipo);
  const savedPath = String(saved || '').split('?')[0].toLowerCase();

  // The first accessory batch used one transparent-cover photo for every cover.
  // Alternate the two local cover references while preserving later custom photos.
  if (type === 'accesorio' && model.startsWith('coverpara')) {
    const sharedCover = savedPath.endsWith('/img/accesorios/cover-transparente.jpg');
    if (!saved || sharedCover) {
      let hash = 0;
      for (const character of model) hash = (hash * 31 + character.charCodeAt(0)) | 0;
      const covers = [
        '/img/accesorios/cover-transparente.jpg',
        '/img/accesorios/covers-variados.jpg'
      ];
      const base = saved && /^https:\/\//i.test(saved)
        ? saved
        : 'https://d-luxe-rubio-comunications.vercel.app/';
      return new URL(covers[Math.abs(hash) % covers.length], base).toString();
    }
  }

  if (saved) return saved;
  return images[brand + '|' + model] || null;
}

module.exports = { productImageFor };
