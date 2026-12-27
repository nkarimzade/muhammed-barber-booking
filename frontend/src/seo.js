// What search engines are told about each page. scripts/prerender.mjs writes it into the page's own HTML at build time.
import { servicePages } from './servicePages.js'

// The address without www redirects here, so every link we publish must carry it.
export const siteUrl = 'https://www.mamirandevu.com'
const shopId = `${siteUrl}/#berber`
const image = `${siteUrl}/og.jpg`

export const pages = {
  '/': {
    title: 'Çankırı Berber | Muhammed Barber, Online Randevu',
    description:
      "Çankırı Merkez'de berber: saç kesimi, fade, sakal tıraşı, damat ve çocuk kesimi. Fiyatları gör, boş saati seç, online randevunu al. Pzt-Cmt 10:00-21:00.",
  },
  '/randevu': {
    title: 'Çankırı Berber Randevusu Al | Muhammed Barber',
    description:
      "Çankırı Merkez'de berber randevunu telefonla aramadan al: işlemi, günü ve boş saati seç, adını ve numaranı yaz.",
    name: 'Randevu al',
  },
  ...Object.fromEntries(
    servicePages.map((page) => [page.path, { title: page.title, description: page.description, name: page.heading, service: page }]),
  ),
  '/randevu-sorgula': {
    title: 'Randevu Sorgula | Muhammed Barber Çankırı',
    description: "Muhammed Barber'daki randevunu telefon numaranla bul, gerekirse iptal et.",
    name: 'Randevu sorgula',
  },
  '/kvkk': {
    title: 'KVKK Aydınlatma Metni | Muhammed Barber',
    description: 'Muhammed Barber randevu işlemleri için KVKK aydınlatma metni.',
    name: 'KVKK',
  },
}

const shop = {
  '@type': 'HairSalon',
  '@id': shopId,
  name: 'Muhammed Barber',
  description: "Çankırı Merkez'de erkek berberi: saç kesimi, fade, sakal tıraşı, damat bakımı ve çocuk kesimi.",
  url: `${siteUrl}/`,
  image: [image, `${siteUrl}/galery/1.webp`, `${siteUrl}/galery/2.webp`],
  logo: `${siteUrl}/icon-v3-512.png`,
  telephone: '+905364159742',
  priceRange: '200-900 TL',
  currenciesAccepted: 'TRY',
  paymentAccepted: 'Nakit, kart',
  address: {
    '@type': 'PostalAddress',
    addressLocality: 'Merkez',
    addressRegion: 'Çankırı',
    postalCode: '18100',
    addressCountry: 'TR',
  },
  geo: { '@type': 'GeoCoordinates', latitude: 40.598715, longitude: 33.617347 },
  hasMap: 'https://www.google.com/maps/search/?api=1&query=40.598715,33.617347',
  areaServed: { '@type': 'City', name: 'Çankırı' },
  openingHoursSpecification: {
    '@type': 'OpeningHoursSpecification',
    dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
    opens: '10:00',
    closes: '21:00',
  },
  sameAs: ['https://www.instagram.com/zmamix1/'],
  potentialAction: {
    '@type': 'ReserveAction',
    target: `${siteUrl}/randevu`,
    result: { '@type': 'Reservation', name: 'Berber randevusu' },
  },
  hasOfferCatalog: {
    '@type': 'OfferCatalog',
    name: 'Berber hizmetleri',
    itemListElement: servicePages.map((page) => ({
      '@type': 'Offer',
      itemOffered: { '@type': 'Service', name: page.service, url: `${siteUrl}${page.path}` },
    })),
  },
}

function structuredData(path, page) {
  const url = `${siteUrl}${path}`
  const graph = [
    shop,
    { '@type': 'WebSite', '@id': `${siteUrl}/#site`, url: `${siteUrl}/`, name: 'Muhammed Barber', inLanguage: 'tr', publisher: { '@id': shopId } },
    { '@type': 'WebPage', '@id': `${url}#sayfa`, url, name: page.title, description: page.description, inLanguage: 'tr', isPartOf: { '@id': `${siteUrl}/#site` }, about: { '@id': shopId } },
  ]
  if (page.service) {
    graph.push({ '@type': 'Service', '@id': `${url}#hizmet`, name: page.service.heading, serviceType: page.service.service, description: page.description, url, provider: { '@id': shopId }, areaServed: { '@type': 'City', name: 'Çankırı' } })
  }
  if (path !== '/') {
    graph.push({
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Ana sayfa', item: `${siteUrl}/` },
        { '@type': 'ListItem', position: 2, name: page.name, item: url },
      ],
    })
  }
  return { '@context': 'https://schema.org', '@graph': graph }
}

const escape = (text) => text.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;')

export function headFor(path) {
  const page = pages[path]
  // The panel and the 404 page stay out of the results.
  if (!page) return '<title>Muhammed Barber</title>\n    <meta name="robots" content="noindex" />'
  const url = `${siteUrl}${path}`
  const [title, description] = [escape(page.title), escape(page.description)]
  return [
    `<title>${title}</title>`,
    `<meta name="description" content="${description}" />`,
    `<link rel="canonical" href="${url}" />`,
    '<meta name="robots" content="index, follow, max-image-preview:large" />',
    '<meta property="og:type" content="website" />',
    '<meta property="og:locale" content="tr_TR" />',
    '<meta property="og:site_name" content="Muhammed Barber" />',
    `<meta property="og:url" content="${url}" />`,
    `<meta property="og:title" content="${title}" />`,
    `<meta property="og:description" content="${description}" />`,
    `<meta property="og:image" content="${image}" />`,
    '<meta property="og:image:width" content="1200" />',
    '<meta property="og:image:height" content="630" />',
    '<meta property="og:image:alt" content="Muhammed Barber, Çankırı Merkez" />',
    '<meta name="twitter:card" content="summary_large_image" />',
    `<script type="application/ld+json">${JSON.stringify(structuredData(path, page)).replaceAll('<', '\\u003c')}</script>`,
  ].join('\n    ')
}
