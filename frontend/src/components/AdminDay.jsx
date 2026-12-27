import { useEffect, useRef } from 'react'
import { FaBan, FaChevronLeft, FaChevronRight, FaFilePdf, FaPhone, FaRotateRight, FaTrashCan } from 'react-icons/fa6'
import { formatLocalDate } from '../utils/date'
import { formatTurkishMobileInput } from '../utils/phone'

// The shop is open 10:00 - 21:00 and takes a booking every half hour.
const opens = 10 * 60
const closes = 21 * 60
const slots = Array.from({ length: (closes - opens) / 30 }, (_, i) => toTime(opens + i * 30))
const hours = Array.from({ length: (closes - opens) / 60 + 1 }, (_, i) => opens + i * 60)

function toTime(minutes) {
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`
}

function toMinutes(time) {
  const [hour, minute] = String(time).split(':').map(Number)
  return hour * 60 + minute
}

// Durations are typed by hand: "55 dk", "1 saat", "1 saat 15 dk", "90".
function getDuration(text) {
  const value = String(text || '').toLowerCase()
  const hour = Number((value.match(/(\d+(?:[.,]\d+)?)\s*(?:saat|sa)/) || [])[1]?.replace(',', '.') || 0)
  const minute = Number((value.match(/(\d+)\s*(?:dk|dakika|min)/) || [])[1] || 0)
  return Math.round(hour * 60 + minute) || Number((value.match(/\d+/) || [])[0]) || 30
}

function getPrice(text) {
  return Number(String(text || '').replace(/[.\s]/g, '').match(/\d+/)?.[0] || 0)
}

const position = (minutes) => `${((minutes - opens) / (closes - opens)) * 100}%`
const parseDay = (value) => new Date(`${value}T00:00:00`)
const shiftDay = (value, days) => {
  const day = parseDay(value)
  day.setDate(day.getDate() + days)
  return formatLocalDate(day)
}

function formatTotal(minutes) {
  const hour = Math.floor(minutes / 60)
  return [hour && `${hour} sa`, minutes % 60 && `${minutes % 60} dk`].filter(Boolean).join(' ') || '0 dk'
}

function AdminDay({ dashboard, selectedDate, isLoading, onSelectDate, onRefresh, onPdf, onBlock, onDelete, onCloseSlot }) {
  const day = parseDay(selectedDate)
  const now = new Date()
  const today = formatLocalDate(now)
  const minutesNow = now.getHours() * 60 + now.getMinutes()
  const isToday = selectedDate === today
  const monday = shiftDay(selectedDate, -((day.getDay() + 6) % 7))
  const week = Array.from({ length: 7 }, (_, i) => shiftDay(monday, i))
  const closedDays = new Set(dashboard.closedDays.map((item) => item.date))
  const isClosed = (value) => closedDays.has(value) || parseDay(value).getDay() === 0

  const appointments = dashboard.appointments.map((item) => {
    const start = toMinutes(item.time)
    return { ...item, start, duration: getDuration(item.serviceTime) }
  })
  const next = isToday ? appointments.find((item) => item.start + item.duration > minutesNow) : null
  const blocked = dashboard.blockedSlots.filter((slot) => slot.date === selectedDate)
  const income = appointments.reduce((total, item) => total + getPrice(item.servicePrice), 0)
  const busy = appointments.reduce((total, item) => total + item.duration, 0)
  // As on the server: running five minutes into the next half hour does not close it.
  const isTaken = (time) => {
    const at = toMinutes(time)
    return blocked.some((slot) => slot.time === time) || appointments.some((item) => at < item.start + Math.max(item.duration - 5, 30) && at + 30 > item.start)
  }

  // On a telephone the day is wider than the screen: it opens at the next booking, or at the first one.
  const board = useRef(null)
  const startAt = (next || appointments[0])?.start ?? opens
  useEffect(() => {
    const element = board.current
    element.scrollLeft = ((startAt - opens) / (closes - opens)) * (element.scrollWidth - 36) - 24
  }, [startAt, selectedDate])

  return (
    <div className="admin-day" aria-busy={isLoading}>
      <header className="admin-day-head">
        <div>
          <h1>{day.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' })}</h1>
          <p>{day.toLocaleDateString('tr-TR', { weekday: 'long' })}, {day.getFullYear()}</p>
        </div>
        <dl>
          <div><dt>Randevu</dt><dd>{appointments.length}</dd></div>
          <div><dt>Dolu süre</dt><dd>{formatTotal(busy)}</dd></div>
          {income > 0 && <div><dt>Beklenen</dt><dd>{income.toLocaleString('tr-TR')} TL</dd></div>}
        </dl>
      </header>

      <div className="admin-week-bar">
        <button type="button" className="admin-icon-button" aria-label="Önceki hafta" onClick={() => onSelectDate(shiftDay(selectedDate, -7))}><FaChevronLeft aria-hidden="true" /></button>
        <div className="admin-week">
          {week.map((value) => {
            const date = parseDay(value)
            return (
              <button
                type="button"
                key={value}
                className={`${value === selectedDate ? 'is-selected' : ''} ${isClosed(value) ? 'is-closed' : ''} ${value === today ? 'is-today' : ''}`}
                aria-pressed={value === selectedDate}
                aria-label={`${date.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', weekday: 'long' })}${isClosed(value) ? ', kapalı' : ''}`}
                onClick={() => onSelectDate(value)}
              >
                <span>{date.toLocaleDateString('tr-TR', { weekday: 'short' })}</span>
                <strong>{date.getDate()}</strong>
              </button>
            )
          })}
        </div>
        <button type="button" className="admin-icon-button" aria-label="Sonraki hafta" onClick={() => onSelectDate(shiftDay(selectedDate, 7))}><FaChevronRight aria-hidden="true" /></button>
        <div className="admin-day-tools">
          {!isToday && <button type="button" className="admin-quiet-button" onClick={() => onSelectDate(today)}>Bugün</button>}
          <input type="date" aria-label="Tarih seç" value={selectedDate} onChange={(event) => event.target.value && onSelectDate(event.target.value)} />
          <button type="button" className="admin-icon-button" aria-label="Yenile" title="Yenile" onClick={onRefresh}><FaRotateRight className={isLoading ? 'admin-spin' : ''} aria-hidden="true" /></button>
          <button type="button" className="admin-quiet-button" onClick={onPdf}><FaFilePdf aria-hidden="true" />PDF</button>
        </div>
      </div>

      <section className="admin-board" aria-label="Günün doluluğu">
        <div className="admin-board-scroll" ref={board}>
          <div className="admin-board-hours" aria-hidden="true">
            {hours.map((minutes) => <span key={minutes} style={{ left: position(minutes) }}>{toTime(minutes)}</span>)}
          </div>
          <div className="admin-board-track">
            {slots.map((time) => (
              <button
                type="button"
                key={time}
                className="admin-board-slot"
                disabled={isLoading || isTaken(time) || selectedDate < today || (isToday && toMinutes(time) <= minutesNow)}
                style={{ left: position(toMinutes(time)) }}
                aria-label={`${time} boş, saati kapat`}
                title={`${time} boş: kapatmak için seç`}
                onClick={() => onCloseSlot(time)}
              />
            ))}
            {isToday && minutesNow > opens && minutesNow < closes && <i className="admin-board-now" style={{ left: position(minutesNow) }} />}
            {!isLoading && blocked.map((slot) => (
              <span className="admin-board-blocked" key={slot.id} style={{ left: position(toMinutes(slot.time)) }}>Kapalı</span>
            ))}
            {!isLoading && appointments.map((item) => (
              <div
                className={`admin-board-booking ${item.id === next?.id ? 'is-next' : ''}`}
                key={item.id}
                style={{ left: position(item.start), width: `${(Math.max(item.duration, 30) / (closes - opens)) * 100}%` }}
                title={`${item.time} ${item.customerName}, ${item.serviceName}`}
              >
                <b>{item.time}</b>
                <span>{item.customerName.split(' ')[0]}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {isLoading ? (
        <div className="admin-agenda" aria-label="Randevular yükleniyor">
          {[0, 1, 2, 3].map((row) => <i className="admin-skeleton admin-agenda-skeleton" key={row} />)}
        </div>
      ) : appointments.length === 0 ? (
        <div className="admin-agenda-empty">
          <strong>{isClosed(selectedDate) ? 'Dükkân bu gün kapalı' : 'Bu gün boş'}</strong>
          <p>{isClosed(selectedDate) ? 'Müşteriler bu güne randevu alamaz.' : 'Yeni randevular geldikçe burada saat sırasıyla görünür.'}</p>
        </div>
      ) : (
        <ol className="admin-agenda">
          {appointments.map((item) => (
            <li key={item.id} className={item.id === next?.id ? 'is-next' : ''}>
              <time dateTime={`${selectedDate}T${item.time}`}>{item.time}<small>{toTime(item.start + item.duration)}</small></time>
              <div className="admin-agenda-who">
                <h2>{item.customerName}{item.id === next?.id && <em>{item.start <= minutesNow ? 'Koltukta' : 'Sıradaki'}</em>}</h2>
                <p>{item.serviceName}</p>
                {item.customerNote && <q>{item.customerNote}</q>}
              </div>
              <a className="admin-agenda-phone" href={`tel:${item.customerPhone}`}><FaPhone aria-hidden="true" />{formatTurkishMobileInput(item.customerPhone)}</a>
              <span className="admin-agenda-price">{item.servicePrice}</span>
              <div className="admin-agenda-actions">
                <button type="button" onClick={() => onBlock(item)} aria-label={`${item.customerName}: numarayı engelle`}><FaBan aria-hidden="true" />Engelle</button>
                <button type="button" onClick={() => onDelete(item)} aria-label={`${item.customerName}: randevuyu sil`}><FaTrashCan aria-hidden="true" />Sil</button>
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}

export default AdminDay
