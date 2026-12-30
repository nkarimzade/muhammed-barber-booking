import { getAppointmentCutoff, isUpcomingAppointment } from './appointment-lifecycle.js'
import { getServiceMinutes } from './booking-slots.js'

// "500 TL", "1.250 TL"
export function getPrice(text) {
  return Number(String(text || '').replace(/[.\s]/g, '').match(/\d+/)?.[0] || 0)
}

// What stays of a booking for the reports: no name, telephone or note.
export function toVisit(appointment, status = 'done') {
  return {
    date: appointment.date,
    time: appointment.time,
    serviceName: appointment.serviceName || '',
    price: getPrice(appointment.servicePrice),
    minutes: getServiceMinutes(appointment.serviceTime),
    status,
  }
}

export function shiftDate(date, days) {
  const value = new Date(`${date}T12:00:00Z`)
  value.setUTCDate(value.getUTCDate() + days)
  return value.toISOString().slice(0, 10)
}

const weekday = (date) => new Date(`${date}T12:00:00Z`).getUTCDay()

// The week a day is in, Monday to Sunday.
export function getWeek(date) {
  const from = shiftDate(date, -((weekday(date) + 6) % 7))
  return { from, to: shiftDate(from, 6) }
}

const sum = (items, key) => items.reduce((total, item) => total + item[key], 0)

/** `visits` are the week's records from `toVisit`. A booking counts as done once its start time has passed. */
export function buildWeeklyReport({ from, to }, visits, { closedDates = [], previous = null, isComplete = true, now = new Date() } = {}) {
  const cutoff = getAppointmentCutoff(now)
  const closed = new Set(closedDates)
  const kept = visits.filter((visit) => visit.status !== 'cancelled')
  const done = kept.filter((visit) => !isUpcomingAppointment(visit, cutoff))
  const upcoming = kept.filter((visit) => isUpcomingAppointment(visit, cutoff))

  const days = Array.from({ length: 7 }, (_, index) => {
    const date = shiftDate(from, index)
    const came = done.filter((visit) => visit.date === date)
    const waiting = upcoming.filter((visit) => visit.date === date)
    return {
      date,
      count: came.length,
      income: sum(came, 'price'),
      minutes: sum(came, 'minutes'),
      upcomingCount: waiting.length,
      upcomingIncome: sum(waiting, 'price'),
      isClosed: (weekday(date) === 0 || closed.has(date)) && !came.length && !waiting.length,
    }
  })

  const services = new Map()
  for (const visit of done) {
    const name = visit.serviceName || 'Diğer'
    const service = services.get(name) || { name, count: 0, income: 0 }
    service.count += 1
    service.income += visit.price
    services.set(name, service)
  }

  const hours = new Map()
  for (const visit of done) {
    const hour = String(visit.time).slice(0, 2)
    hours.set(hour, (hours.get(hour) || 0) + 1)
  }
  const [busiestHour] = [...hours].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
  const bestDay = [...days].sort((a, b) => b.income - a.income)[0]
  const income = sum(done, 'price')

  return {
    from,
    to,
    isComplete,
    income,
    count: done.length,
    average: done.length ? Math.round(income / done.length) : 0,
    minutes: sum(done, 'minutes'),
    cancelled: visits.length - kept.length,
    upcomingCount: upcoming.length,
    upcomingIncome: sum(upcoming, 'price'),
    days,
    services: [...services.values()].sort((a, b) => b.income - a.income || a.name.localeCompare(b.name, 'tr')),
    bestDay: bestDay.income > 0 ? { date: bestDay.date, income: bestDay.income } : null,
    busiestHour: busiestHour ? { hour: `${busiestHour[0]}:00`, count: busiestHour[1] } : null,
    previous,
  }
}
