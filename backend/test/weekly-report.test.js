import test from 'node:test'
import assert from 'node:assert/strict'
import { purgePastAppointments } from '../src/appointment-lifecycle.js'
import { createAppointmentsPdf } from '../src/appointments-pdf.js'
import { buildWeeklyReport, getPrice, getWeek, toVisit } from '../src/weekly-report.js'
import { createWeeklyReportPdf, getWeekTitle } from '../src/weekly-report-pdf.js'

const booking = (date, time, servicePrice = '500 TL', serviceName = 'Saç kesimi') => ({
  date, time, servicePrice, serviceName, serviceTime: '35 dk', customerName: 'Ali Örnek', customerPhone: '5550000010', numberId: '5550000010', customerNote: 'not',
})
const week = { from: '2026-12-28', to: '2027-01-03' }
const now = new Date('2026-12-30T12:00:00Z') // 15:00 in Istanbul

test('a week runs from Monday to Sunday, also across a new year', () => {
  for (const date of ['2026-12-28', '2026-12-31', '2027-01-03']) assert.deepEqual(getWeek(date), week)
  assert.equal(getWeek('2027-01-04').from, '2027-01-04')
  assert.equal(getWeekTitle(week), '28 Aralık - 3 Ocak')
  assert.equal(getWeekTitle({ from: '2026-12-07', to: '2026-12-13' }), '7 - 13 Aralık')
})

test('prices are read as the admin types them', () => {
  assert.deepEqual(['500 TL', '1.250 TL', '₺350', '', undefined].map(getPrice), [500, 1250, 350, 0, 0])
})

test('the record kept for the report holds no personal data', () => {
  assert.deepEqual(toVisit(booking('2026-12-28', '10:00')), { date: '2026-12-28', time: '10:00', serviceName: 'Saç kesimi', price: 500, minutes: 35, status: 'done' })
})

test('only bookings whose time has passed count as income; cancelled ones are counted apart', () => {
  const report = buildWeeklyReport(week, [
    toVisit(booking('2026-12-28', '10:00')),
    toVisit(booking('2026-12-30', '14:30', '1.250 TL', 'Damat bakımı')),
    toVisit(booking('2026-12-30', '14:00')),
    toVisit(booking('2026-12-30', '15:30', '350 TL')),
    toVisit(booking('2026-12-29', '11:00'), 'cancelled'),
  ], { closedDates: ['2027-01-01'], now })
  assert.equal(report.income, 2250)
  assert.equal(report.count, 3)
  assert.equal(report.average, 750)
  assert.equal(report.minutes, 105)
  assert.equal(report.cancelled, 1)
  assert.deepEqual([report.upcomingCount, report.upcomingIncome], [1, 350])
  assert.deepEqual(report.days.map((day) => day.count), [1, 0, 2, 0, 0, 0, 0])
  assert.deepEqual(report.days.map((day) => day.isClosed), [false, false, false, false, true, false, true])
  assert.deepEqual(report.services[0], { name: 'Damat bakımı', count: 1, income: 1250 })
  assert.equal(report.bestDay.date, '2026-12-30')
  assert.deepEqual(report.busiestHour, { hour: '14:00', count: 2 })
})

test('an empty week has zeros and no best day', () => {
  const report = buildWeeklyReport(week, [], { now })
  assert.deepEqual([report.income, report.average, report.bestDay, report.busiestHour], [0, 0, null, null])
})

test('cleanup archives each booking in the batch that deletes it and stays below the write limit', async () => {
  const docs = new Map(Array.from({ length: 300 }, (_, index) => [String(index), booking('2026-12-01', '10:00')]))
  const visits = new Map(), sizes = []
  const collection = { where: (_, operator) => {
    const query = { limit(value) { query.most = value; return query }, async get() {
      const found = operator === '<' ? [...docs].slice(0, query.most).map(([id, data]) => ({ id, ref: id, data: () => data })) : []
      return { docs: found, size: found.length, empty: !found.length }
    } }
    return query
  } }
  const createBatch = () => {
    const writes = []
    return { set: (id, data) => writes.push(() => visits.set(id, data)), delete: (id) => writes.push(() => docs.delete(id)), async commit() { sizes.push(writes.length); writes.forEach((write) => write()) } }
  }
  assert.equal(await purgePastAppointments(collection, createBatch, now, (batch, doc) => batch.set(doc.id, toVisit(doc.data()))), 300)
  assert.equal(docs.size, 0)
  assert.equal(visits.size, 300)
  assert.ok(sizes.every((size) => size <= 500))
})

test('both PDFs are made, also empty and with very long texts', async () => {
  const long = { ...booking('2026-12-30', '10:00'), customerName: 'A'.repeat(300), customerNote: 'uzun not '.repeat(900) }
  const report = buildWeeklyReport(week, [toVisit(booking('2026-12-28', '10:00'))], { now })
  for (const pdf of await Promise.all([
    createAppointmentsPdf('2026-12-30', []), createAppointmentsPdf('2026-12-30', [long]),
    createWeeklyReportPdf(report), createWeeklyReportPdf(buildWeeklyReport(week, [], { now })),
  ])) assert.equal(pdf.subarray(0, 5).toString(), '%PDF-')
})
