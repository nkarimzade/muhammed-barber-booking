import { FaBan, FaCalendarCheck, FaChevronLeft, FaChevronRight, FaFilePdf, FaPhone, FaRotateRight, FaTrashCan, FaWallet } from 'react-icons/fa6'
import { formatLocalDate } from '../utils/date'
import { formatTurkishMobileInput } from '../utils/phone'

// The shop is open 10:00 - 21:00 and takes a booking every half hour.
const opens = 10 * 60
const closes = 21 * 60
const slots = Array.from({ length: (closes - opens) / 30 }, (_, i) => toTime(opens + i * 30))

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

const initials = (name) => name.split(' ').filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toLocaleUpperCase('tr-TR')
const money = (value) => `${value.toLocaleString('tr-TR')} TL`

function AdminDay({ dashboard, week, selectedDate, isLoading, onSelectDate, onRefresh, onPdf, onBlock, onDelete, onCloseSlot }) {
  const day = parseDay(selectedDate)
  const now = new Date()
  const today = formatLocalDate(now)
  const minutesNow = now.getHours() * 60 + now.getMinutes()
  const isToday = selectedDate === today
  const closedDays = new Set(dashboard.closedDays.map((item) => item.date))
  const isClosed = (value) => closedDays.has(value) || parseDay(value).getDay() === 0

  const appointments = dashboard.appointments.map((item) => {
    const start = toMinutes(item.time)
    return { ...item, start, duration: getDuration(item.serviceTime) }
  })
  const next = isToday ? appointments.find((item) => item.start + item.duration > minutesNow) : appointments[0]
  const nextLabel = !isToday ? 'Günün ilk müşterisi' : next?.start <= minutesNow ? 'Şu an koltukta' : 'Sıradaki müşteri'
  const blocked = new Set(dashboard.blockedSlots.filter((slot) => slot.date === selectedDate).map((slot) => slot.time))
  const income = appointments.reduce((total, item) => total + getPrice(item.servicePrice), 0)
  const busy = appointments.reduce((total, item) => total + item.duration, 0)
  // As on the server: running five minutes into the next half hour does not close it.
  const bookingAt = (time) => {
    const at = toMinutes(time)
    return appointments.find((item) => at < item.start + Math.max(item.duration - 5, 30) && at + 30 > item.start)
  }
  const taken = slots.filter((time) => bookingAt(time)).length
  const open = isClosed(selectedDate) && !appointments.length ? 0 : slots.length - blocked.size
  const fullness = open > 0 ? Math.min(100, Math.round((taken / open) * 100)) : 0
  const serviceColor = (id) => `is-tone-${(Math.max(0, dashboard.services.findIndex((service) => service.id === id)) % 5) + 1}`

  // The week the chosen day is in, Monday first.
  const monday = shiftDay(selectedDate, -((day.getDay() + 6) % 7))
  const days = Array.from({ length: 7 }, (_, i) => {
    const value = shiftDay(monday, i)
    const items = value === selectedDate ? appointments : week.filter((item) => item.date === value)
    return { value, date: parseDay(value), count: items.length, income: items.reduce((total, item) => total + getPrice(item.servicePrice), 0) }
  })
  const highest = Math.max(1, ...days.map((item) => item.income))
  const weekIncome = days.reduce((total, item) => total + item.income, 0)
  // The server keeps a booking for seven days, so an older week is no longer whole.
  const isOldWeek = monday < shiftDay(today, -7)

  return (
    <div className="admin-day" aria-busy={isLoading}>
      <header className="admin-day-head">
        <div>
          <h1>{day.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', weekday: 'long' })}</h1>
          <p>{isLoading ? 'Randevular yükleniyor' : appointments.length ? `${appointments.length} randevu var, ilki saat ${appointments[0].time}` : isClosed(selectedDate) ? 'Dükkân kapalı' : 'Henüz randevu yok'}</p>
        </div>
        <div className="admin-day-tools">
          {!isToday && <button type="button" className="admin-quiet-button" onClick={() => onSelectDate(today)}>Bugün</button>}
          <div className="admin-date-picker">
            <button type="button" aria-label="Önceki gün" onClick={() => onSelectDate(shiftDay(selectedDate, -1))}><FaChevronLeft aria-hidden="true" /></button>
            <input type="date" aria-label="Tarih seç" value={selectedDate} onChange={(event) => event.target.value && onSelectDate(event.target.value)} />
            <button type="button" aria-label="Sonraki gün" onClick={() => onSelectDate(shiftDay(selectedDate, 1))}><FaChevronRight aria-hidden="true" /></button>
          </div>
          <button type="button" className="admin-icon-button" aria-label="Yenile" title="Yenile" onClick={onRefresh}><FaRotateRight className={isLoading ? 'admin-spin' : ''} aria-hidden="true" /></button>
          <button type="button" className="admin-quiet-button" onClick={onPdf}><FaFilePdf aria-hidden="true" />PDF</button>
        </div>
      </header>

      <div className="admin-day-grid">
        <div className="admin-stats">
          <div className="admin-stat is-coral">
            <FaCalendarCheck aria-hidden="true" />
            <span>Randevu</span>
            <strong>{appointments.length}</strong>
            <small>{formatTotal(busy)} çalışma</small>
          </div>
          <div className="admin-stat is-mint">
            <FaWallet aria-hidden="true" />
            <span>Beklenen kazanç</span>
            <strong>{money(income)}</strong>
            <small>{appointments.length ? `Randevu başına ${money(Math.round(income / appointments.length))}` : 'Randevu geldikçe artar'}</small>
          </div>
          <div className="admin-stat is-sun">
            <svg className="admin-ring" viewBox="0 0 44 44" aria-hidden="true">
              <circle cx="22" cy="22" r="18" />
              <circle cx="22" cy="22" r="18" pathLength="100" strokeDasharray={`${fullness} 100`} />
            </svg>
            <span>Doluluk</span>
            <strong>%{fullness}</strong>
            <small>{Math.max(0, open - taken)} boş saat</small>
          </div>
        </div>

        <section className="admin-panel admin-week" aria-label="Haftalık kazanç">
          <header>
            <div>
              <h2>Haftalık kazanç</h2>
              <p>{isOldWeek ? '7 günden eski randevular silindiği için eksik olabilir' : `Haftanın toplamı ${money(weekIncome)}`}</p>
            </div>
            <div className="admin-week-arrows">
              <button type="button" className="admin-icon-button" aria-label="Önceki hafta" onClick={() => onSelectDate(shiftDay(selectedDate, -7))}><FaChevronLeft aria-hidden="true" /></button>
              <button type="button" className="admin-icon-button" aria-label="Sonraki hafta" onClick={() => onSelectDate(shiftDay(selectedDate, 7))}><FaChevronRight aria-hidden="true" /></button>
            </div>
          </header>
          <div className="admin-bars">
            {days.map(({ value, date, count, income: amount }) => {
              const closed = isClosed(value) && !count
              return (
                <button
                  type="button"
                  key={value}
                  className={`${value === selectedDate ? 'is-selected' : ''} ${closed ? 'is-closed' : ''}`}
                  aria-pressed={value === selectedDate}
                  aria-label={`${date.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', weekday: 'long' })}: ${closed ? 'kapalı' : `${count} randevu, ${money(amount)}`}`}
                  onClick={() => onSelectDate(value)}
                >
                  <span className="admin-bar-plot">
                    <i style={{ height: `${(amount / highest) * 100}%` }}><span className="admin-bar-tip">{closed ? 'Kapalı' : <><b>{money(amount)}</b>{value !== selectedDate && <> · {count} randevu</>}</>}</span></i>
                  </span>
                  <span className="admin-bar-day">{date.toLocaleDateString('tr-TR', { weekday: 'short' })} <b>{date.getDate()}</b></span>
                </button>
              )
            })}
          </div>
        </section>

        <section className="admin-panel admin-customers">
          <h2>Müşteriler</h2>
          {isLoading ? (
            [0, 1, 2, 3].map((row) => <i className="admin-skeleton admin-customer-skeleton" key={row} />)
          ) : appointments.length === 0 ? (
            <p className="admin-customers-empty">{isClosed(selectedDate) ? 'Bu gün kapalı, müşteriler randevu alamaz.' : 'Yeni randevular geldikçe burada görünür.'}</p>
          ) : (
            <ol>
              {appointments.map((item) => (
                <li key={item.id}>
                  <span className={`admin-avatar ${serviceColor(item.serviceId)}`} aria-hidden="true">{initials(item.customerName)}</span>
                  <div className="admin-customer-name">
                    <h3>{item.customerName}</h3>
                    <p>{item.serviceName}</p>
                    {item.customerNote && <q>{item.customerNote}</q>}
                  </div>
                  <time dateTime={`${selectedDate}T${item.time}`}>{item.time}<small>{item.duration} dk</small></time>
                  <strong className="admin-customer-price">{item.servicePrice}</strong>
                  <div className="admin-customer-actions">
                    <a href={`tel:${item.customerPhone}`} aria-label={`${item.customerName}: ara, ${formatTurkishMobileInput(item.customerPhone)}`} title={formatTurkishMobileInput(item.customerPhone)}><FaPhone aria-hidden="true" /></a>
                    <button type="button" aria-label={`${item.customerName}: numarayı engelle`} title="Numarayı engelle" onClick={() => onBlock(item)}><FaBan aria-hidden="true" /></button>
                    <button type="button" aria-label={`${item.customerName}: randevuyu sil`} title="Randevuyu sil" onClick={() => onDelete(item)}><FaTrashCan aria-hidden="true" /></button>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </section>

        <section className="admin-next">
          <h2>{next ? nextLabel : 'Sıradaki müşteri'}</h2>
          {next ? (
            <>
              <strong>{next.time}</strong>
              <h3>{next.customerName}</h3>
              <p>{next.serviceName}, {next.duration} dk</p>
              <a href={`tel:${next.customerPhone}`}><FaPhone aria-hidden="true" />{formatTurkishMobileInput(next.customerPhone)}</a>
            </>
          ) : (
            <p>{isLoading ? 'Yükleniyor' : 'Bekleyen müşteri yok.'}</p>
          )}
        </section>

        <section className="admin-panel admin-hours">
          <h2>Günün saatleri</h2>
          <p>{isClosed(selectedDate) ? 'Bu gün kapalı.' : 'Boş bir saate basıp onu kapatabilirsin.'}</p>
          <div>
            {slots.map((time) => {
              const booking = bookingAt(time)
              const isPast = selectedDate < today || (isToday && toMinutes(time) <= minutesNow)
              const state = booking ? 'is-taken' : blocked.has(time) || isClosed(selectedDate) ? 'is-blocked' : isPast ? 'is-past' : ''
              return (
                <button
                  type="button"
                  key={time}
                  className={state}
                  disabled={isLoading || Boolean(state)}
                  aria-label={`${time}, ${booking ? booking.customerName : state === 'is-blocked' ? 'kapalı' : state === 'is-past' ? 'geçti' : 'boş, kapatmak için seç'}`}
                  onClick={() => onCloseSlot(time)}
                >
                  {time}
                  <small>{booking ? booking.customerName.split(' ')[0] : state === 'is-blocked' ? 'Kapalı' : state === 'is-past' ? 'Geçti' : 'Boş'}</small>
                </button>
              )
            })}
          </div>
        </section>
      </div>
    </div>
  )
}

export default AdminDay
