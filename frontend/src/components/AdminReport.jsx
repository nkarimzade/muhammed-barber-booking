import { useCallback, useEffect, useState } from 'react'
import { FaChevronLeft, FaChevronRight, FaCoins, FaFilePdf, FaRotateRight, FaUserCheck, FaWallet } from 'react-icons/fa6'
import { formatLocalDate } from '../utils/date'

const parseDay = (value) => new Date(`${value}T00:00:00`)
const shiftDay = (value, days) => {
  const day = parseDay(value)
  day.setDate(day.getDate() + days)
  return formatLocalDate(day)
}
const dayMonth = (value) => parseDay(value).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' })
const number = (value) => value.toLocaleString('tr-TR')
const money = (value) => `${number(value)} TL`
const weekTitle = ({ from, to }) => (from.slice(0, 7) === to.slice(0, 7) ? `${Number(from.slice(8))} - ${dayMonth(to)}` : `${dayMonth(from)} - ${dayMonth(to)}`)

function formatMinutes(minutes) {
  const hour = Math.floor(minutes / 60)
  return [hour && `${hour} sa`, minutes % 60 && `${minutes % 60} dk`].filter(Boolean).join(' ') || '0 dk'
}

function getNote(report) {
  if (!report.isComplete) return 'Bu haftanın eski randevuları silindiği için rapor eksik.'
  if (report.upcomingCount) return `${report.upcomingCount} randevu daha var, ${money(report.upcomingIncome)} bekleniyor.`
  if (report.previous) return `Önceki hafta ${report.previous.count} müşteri geldi, ${money(report.previous.income)} kazanıldı.`
  return 'Bu haftanın tamamlanan randevuları.'
}

/** The week in figures: what was earned, who came, the days and the services. */
function AdminReport({ apiBaseUrl, authHeaders, onPdf }) {
  const [date, setDate] = useState(() => formatLocalDate(new Date()))
  const [report, setReport] = useState(null)
  const [error, setError] = useState('')
  const [isLoading, setIsLoading] = useState(true)

  const load = useCallback(async (signal) => {
    setIsLoading(true)
    setError('')
    try {
      const response = await fetch(`${apiBaseUrl}/api/admin/report?date=${date}`, { headers: authHeaders, signal })
      const data = await response.json()
      if (!response.ok) throw new Error(data.message || 'Rapor alınamadı.')
      setReport(data.report)
      setIsLoading(false)
    } catch (problem) {
      if (signal?.aborted) return
      setReport(null)
      setError(problem instanceof TypeError || problem instanceof SyntaxError ? 'Rapor alınamadı. Bağlantını kontrol edip yenile.' : problem.message)
      setIsLoading(false)
    }
  }, [apiBaseUrl, authHeaders, date])

  useEffect(() => {
    const request = new AbortController()
    load(request.signal)
    return () => request.abort()
  }, [load])

  const today = formatLocalDate(new Date())
  const isThisWeek = report ? report.from <= today && today <= report.to : date === today
  const highest = Math.max(1, ...(report?.days.map((day) => day.income) || []))
  const mostEarned = Math.max(1, ...(report?.services.map((service) => service.income) || []))

  return (
    <div className="admin-report" aria-busy={isLoading}>
      <header className="admin-day-head">
        <div>
          <h1>{report ? weekTitle(report) : 'Haftalık rapor'}</h1>
          <p>{isLoading ? 'Rapor hazırlanıyor' : report ? getNote(report) : 'Rapor gösterilemiyor'}</p>
        </div>
        <div className="admin-day-tools">
          {!isThisWeek && <button type="button" className="admin-quiet-button" onClick={() => setDate(today)}>Bu hafta</button>}
          <button type="button" className="admin-icon-button" aria-label="Önceki hafta" title="Önceki hafta" onClick={() => setDate(shiftDay(date, -7))}><FaChevronLeft aria-hidden="true" /></button>
          <button type="button" className="admin-icon-button" aria-label="Sonraki hafta" title="Sonraki hafta" disabled={isThisWeek} onClick={() => setDate(shiftDay(date, 7))}><FaChevronRight aria-hidden="true" /></button>
          <button type="button" className="admin-icon-button" aria-label="Yenile" title="Yenile" onClick={() => load()}><FaRotateRight className={isLoading ? 'admin-spin' : ''} aria-hidden="true" /></button>
          <button type="button" className="admin-quiet-button" disabled={!report || isLoading} onClick={() => onPdf(report.from)}><FaFilePdf aria-hidden="true" />PDF</button>
        </div>
      </header>

      {error && <p className="admin-status" role="alert">{error}</p>}

      {report && (
        <div className="admin-report-grid">
          <div className="admin-stats">
            <div className="admin-stat is-mint">
              <FaWallet aria-hidden="true" />
              <span>Kazanç</span>
              <strong>{money(report.income)}</strong>
              <small>Gelen müşterilerden</small>
            </div>
            <div className="admin-stat is-coral">
              <FaUserCheck aria-hidden="true" />
              <span>Gelen müşteri</span>
              <strong>{report.count}</strong>
              <small>{report.cancelled} iptal</small>
            </div>
            <div className="admin-stat is-sun">
              <FaCoins aria-hidden="true" />
              <span>Müşteri başına</span>
              <strong>{money(report.average)}</strong>
              <small>{formatMinutes(report.minutes)} çalışma</small>
            </div>
          </div>

          <section className="admin-panel" aria-labelledby="report-days">
            <h2 id="report-days">Günlere göre kazanç</h2>
            <ol className="admin-bars admin-report-bars">
              {report.days.map((day) => (
                <li key={day.date} className={`${report.bestDay?.date === day.date ? 'is-best' : ''} ${day.isClosed ? 'is-closed' : ''}`}>
                  <span className="admin-bar-plot">
                    <i style={{ height: `${(day.income / highest) * 100}%` }}><span className="admin-bar-tip">{day.isClosed ? 'Kapalı' : number(day.income)}</span></i>
                  </span>
                  <span className="admin-bar-day">{parseDay(day.date).toLocaleDateString('tr-TR', { weekday: 'short' })} <b>{Number(day.date.slice(8))}</b></span>
                  <small>{day.count} kişi</small>
                </li>
              ))}
            </ol>
          </section>

          <section className="admin-panel" aria-labelledby="report-services">
            <h2 id="report-services">Hizmetler</h2>
            {report.services.length ? (
              <ol className="admin-report-services">
                {report.services.map((service) => (
                  <li key={service.name}>
                    <h3>{service.name}</h3>
                    <strong>{money(service.income)}</strong>
                    <i><b style={{ width: `${(service.income / mostEarned) * 100}%` }} /></i>
                    <small>{service.count} kişi</small>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="admin-customers-empty">Tamamlanan randevular burada görünür.</p>
            )}
          </section>

          <dl className="admin-next admin-report-facts">
            <div><dt>En kazançlı gün</dt><dd>{report.bestDay ? parseDay(report.bestDay.date).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', weekday: 'long' }) : '-'}</dd></div>
            <div><dt>En yoğun saat</dt><dd>{report.busiestHour ? `${report.busiestHour.hour}, ${report.busiestHour.count} müşteri` : '-'}</dd></div>
            <div><dt>Önceki hafta</dt><dd>{report.previous ? `${report.previous.count} müşteri, ${money(report.previous.income)}` : 'Kayıt yok'}</dd></div>
          </dl>
        </div>
      )}
    </div>
  )
}

export default AdminReport
