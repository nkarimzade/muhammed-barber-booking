import { useEffect, useState } from 'react'
import { FaChevronRight } from 'react-icons/fa6'
import Footer from '../components/Footer'
import { servicePages } from '../servicePages'
import './ServicePage.css'

const apiBaseUrl = import.meta.env.VITE_API_URL || ''

function ServicePage({ page }) {
  // Prices are changed in the panel, so what it says wins over what was built in.
  const [current, setCurrent] = useState(page)

  useEffect(() => {
    const request = new AbortController()
    fetch(`${apiBaseUrl}/api/services`, { signal: request.signal })
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        const found = data?.services?.find((service) => service.id === page.id)
        if (found) setCurrent({ price: found.price || page.price, time: found.time || page.time })
      })
      .catch(() => {})
    return () => request.abort()
  }, [page])

  return (
    <main className="service-page" id="top">
      <article>
        <nav aria-label="Konum"><a href="/">Ana sayfa</a> / {page.service}</nav>
        <div className={`service-page-top ${page.image ? '' : 'has-no-image'}`}>
          <div>
            <h1>{page.heading}</h1>
            <p className="service-page-lead">{page.lead}</p>
            <dl>
              <div><dt>Fiyat</dt><dd>{current.price}</dd></div>
              <div><dt>Süre</dt><dd>{current.time}</dd></div>
              <div><dt>Açık</dt><dd>Pzt-Cmt 10:00-21:00</dd></div>
            </dl>
            <div className="service-page-actions">
              <a className="service-page-book" href={`/randevu?service=${page.id}`}>Randevu al <FaChevronRight aria-hidden="true" /></a>
              <a href="tel:+905364159742">0536 415 97 42</a>
            </div>
          </div>
          {page.image && <img src={page.image.src} alt={page.image.alt} width="1000" height="1334" fetchPriority="high" />}
        </div>

        <div className="service-page-text">
          {page.sections.map((section) => (
            <section key={section.title}><h2>{section.title}</h2><p>{section.text}</p></section>
          ))}
        </div>

        <section className="service-page-questions">
          <h2>Sık sorulanlar</h2>
          {page.questions.map((item) => (
            <div key={item.question}><h3>{item.question}</h3><p>{item.answer}</p></div>
          ))}
        </section>

        <section className="service-page-others">
          <h2>Diğer hizmetler</h2>
          <ul>
            {servicePages.filter((other) => other !== page).map((other) => (
              <li key={other.path}><a href={other.path}>{other.heading} <FaChevronRight aria-hidden="true" /></a></li>
            ))}
          </ul>
        </section>
      </article>
      <Footer />
    </main>
  )
}

export default ServicePage
