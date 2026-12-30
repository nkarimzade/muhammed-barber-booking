import { readFileSync } from 'node:fs'
import test from 'node:test'
import assert from 'node:assert/strict'
import * as lifecycle from '../src/appointment-lifecycle.js'
import * as slots from '../src/booking-slots.js'
import * as weekly from '../src/weekly-report.js'

// The real queries of db.js on an in-memory Firestore; no credentials or network.
function openStore() {
  const data = {}
  let nextId = 0
  const compare = { '==': (a, b) => a === b, '<': (a, b) => a < b, '>=': (a, b) => a >= b, '<=': (a, b) => a <= b }
  const collection = (name) => {
    const records = (data[name] ||= new Map())
    const doc = (id = `auto-${nextId++}`) => ({ id, records, get: async () => ({ id, exists: records.has(id), data: () => records.get(id) }) })
    const query = (filters = [], order = null, most = Infinity) => ({
      where: (...filter) => query([...filters, filter], order, most),
      orderBy: (field) => query(filters, field, most),
      limit: (count) => query(filters, order, count),
      async get() {
        const docs = [...records]
          .filter(([, record]) => filters.every(([field, operator, value]) => compare[operator](record[field], value)))
          .sort(([, a], [, b]) => (order ? String(a[order]).localeCompare(String(b[order])) : 0))
          .slice(0, most)
          .map(([id, record]) => ({ id, ref: doc(id), data: () => record }))
        return { docs, size: docs.length, empty: !docs.length }
      },
    })
    return { doc, ...query() }
  }
  const batch = () => {
    const writes = []
    return {
      set: (ref, record) => writes.push(() => ref.records.set(ref.id, record)),
      delete: (ref) => writes.push(() => ref.records.delete(ref.id)),
      commit: async () => writes.forEach((write) => write()),
    }
  }
  const given = { ...lifecycle, ...slots, ...weekly, firestore: { collection, batch }, defaultServices: [] }
  const source = readFileSync(new URL('../src/db.js', import.meta.url), 'utf8')
  const body = source.slice(source.indexOf('const servicesCollection')).replace(/^export /gm, '')
  const db = new Function(...Object.keys(given), `${body}\nreturn { getWeeklyReport, deleteAppointment, deletePastAppointments }`)(...Object.values(given))
  const book = (date, time, servicePrice) =>
    data.appointments.set(`${date}_${time.replace(':', '')}`, { date, time, servicePrice, serviceName: 'Saç kesimi', serviceTime: '35 dk', customerName: 'Ali Örnek', customerPhone: '5550000010', customerNote: 'not' })
  return { data, book, ...db }
}

test('income stays in the report after cleanup, and nothing personal is kept', async () => {
  const store = openStore()
  store.book('2026-12-14', '10:00', '500 TL')
  store.book('2026-12-21', '10:00', '350 TL')
  store.book('2026-12-29', '10:00', '900 TL')
  store.book('2026-12-31', '18:00', '200 TL')
  const now = new Date('2026-12-30T12:00:00Z')
  assert.equal(await store.deletePastAppointments(now), 2)
  assert.equal(store.data.appointments.size, 2)
  assert.doesNotMatch(JSON.stringify([...store.data.visits]), /Ali|5550000010|not/)

  const report = await store.getWeeklyReport('2026-12-30', now)
  assert.deepEqual([report.income, report.count, report.upcomingIncome], [900, 1, 200])
  assert.deepEqual(report.previous, { income: 350, count: 1 })
  assert.equal((await store.getWeeklyReport('2026-12-14', now)).income, 500)
})

test('a cancelled booking is counted apart, also when its time is booked again', async () => {
  const store = openStore()
  const now = new Date('2026-12-30T12:00:00Z')
  store.book('2026-12-29', '10:00', '500 TL')
  await store.deleteAppointment('2026-12-29_1000')
  store.book('2026-12-29', '10:00', '350 TL')
  const report = await store.getWeeklyReport('2026-12-29', now)
  assert.deepEqual([report.income, report.count, report.cancelled], [350, 1, 1])
})

test('a week older than the archive is marked as not whole', async () => {
  const store = openStore()
  const now = new Date('2026-12-30T12:00:00Z')
  store.book('2026-12-18', '10:00', '500 TL')
  await store.deletePastAppointments(now)
  assert.equal((await store.getWeeklyReport('2026-12-18', now)).isComplete, false)
  assert.equal((await store.getWeeklyReport('2026-12-30', now)).isComplete, true)
})
