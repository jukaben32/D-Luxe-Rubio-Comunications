// Public product-reference images. Store-owned imagen_url values always take precedence.
// Phones and tablets use device-specific reference photos; laptop images use manufacturer CDNs.
const gsmarena = (slug) => 'https://fdn2.gsmarena.com/vv/bigpic/' + slug + '.jpg';

const images = {
  'apple|iphone17promax': gsmarena('apple-iphone-17-pro-max'),
  'apple|iphone17pro': gsmarena('apple-iphone-17-pro'),
  'apple|iphoneair': gsmarena('apple-iphone-17-air'),
  'apple|iphone17': gsmarena('apple-iphone-17'),
  'apple|iphone16': gsmarena('apple-iphone-16'),
  'apple|iphone16promax': gsmarena('apple-iphone-16-pro-max'),
  'apple|iphone15promax': gsmarena('apple-iphone-15-pro-max'),
  'apple|iphone14promax': gsmarena('apple-iphone-14-pro-max'),
  'apple|iphone15': gsmarena('apple-iphone-15'),
  'apple|iphone13': gsmarena('apple-iphone-13'),
  'apple|iphone12': gsmarena('apple-iphone-12'),
  'samsung|galaxys26ultra': gsmarena('samsung-galaxy-s26-ultra'),
  'samsung|galaxys26': gsmarena('samsung-galaxy-s26'),
  'samsung|galaxyzflip7': gsmarena('samsung-galaxy-z-flip7'),
  'samsung|galaxya07': gsmarena('samsung-galaxy-a07'),
  'samsung|galaxya17': gsmarena('samsung-galaxy-a17'),
  'samsung|galaxys24ultra': gsmarena('samsung-galaxy-s24-ultra'),
  'samsung|galaxys23': gsmarena('samsung-galaxy-s23'),
  'samsung|galaxytaba11': gsmarena('samsung-galaxy-tab-a11'),
  'samsung|galaxytaba9': gsmarena('samsung-galaxy-tab-a9'),
  'samsung|galaxytabs10+': gsmarena('samsung-galaxy-tab-s10-plus'),
  'xiaomi|redminote14': gsmarena('xiaomi-redmi-note-14-4g'),
  'xiaomi|redmi15c': gsmarena('xiaomi-redmi-15c'),
  'tecno|spark40': gsmarena('tecno-spark-40'),
  'infinix|hot60': gsmarena('infinix-hot-60'),
  'motorola|motog15': gsmarena('motorola-moto-g15'),
  'honor|x6c': gsmarena('honor-x6c'),
  'dell|latitude5400i7': 'https://i.dell.com/is/image/DellContent/content/dam/ss2/product-images/dell-client-products/notebooks/latitude-notebooks/14-5400/global-spi/ng/notebook-latitude-14-5400-nt-relsize-500-ng.psd?fmt=jpg',
  'lenovo|ideapad': 'https://p3-ofp.static.pub/ShareResource/na/subseries/hero/lenovo-ideapad-slim-3i-15inch-gen8-abyss-blue.png?height=584&width=584',
  'apple|macbookair2017': 'https://cdsassets.apple.com/live/7WUAS350/images/macbook-air/macbook-air-2017-device.jpg'
};

function normalize(value) {
  return String(value || '').normalize('NFD').replace(/[\\u0300-\\u036f]/g, '').toLowerCase().replace(/[^a-z0-9+]/g, '');
}

function productImageFor(product) {
  const saved = product?.image_url || product?.imagen_url;
  if (saved) return saved;
  const brand = normalize(product?.brand ?? product?.marca);
  const model = normalize(product?.model ?? product?.modelo);
  return images[brand + '|' + model] || null;
}

module.exports = { productImageFor };
