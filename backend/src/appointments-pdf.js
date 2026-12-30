import { getServiceMinutes } from './booking-slots.js'
import { colors, createPdf, formatDate, formatMinutes, margin, money } from './pdf-design.js'
import { getPrice } from './weekly-report.js'

const tones = ['#ffd9ce', '#c8f2e5', '#ffebb5', '#cfe6ff', '#f8d3e6']
const formatPhone = (phone) => String(phone || '-').replace(/^(\d{3})(\d{3})(\d{2})(\d{2})$/, '0$1 $2 $3 $4')

/** The day's bookings, to print and hang beside the mirror. */
export function createAppointmentsPdf(date, appointments) {
  const items = [...appointments].sort((a, b) => String(a.time || '').localeCompare(String(b.time || '')))
  const income = items.reduce((total, item) => total + getPrice(item.servicePrice), 0)
  const minutes = items.reduce((total, item) => total + getServiceMinutes(item.serviceTime), 0)
  const heading = formatDate(date, { day: 'numeric', month: 'long', weekday: 'long' })

  return createPdf(date, (page) => {
    const { doc, width, bottom, text, wrap } = page
    const at = { time: margin + 12, name: margin + 76, service: margin + 232, phone: margin + 372, price: margin + width - 12 }
    const serviceNames = [...new Set(items.map((item) => item.serviceName))]
    let y = page.head('Günlük randevular', heading, items.length ? `${items.length} randevu, ilki saat ${items[0].time}` : 'Bu tarihte randevu yok')
    y = page.cards(y, [
      ['Randevu', String(items.length), items.length ? `Son randevu ${items.at(-1).time}` : 'Henüz yok', colors.coral],
      ['Beklenen kazanç', money(income), items.length ? `Randevu başına ${money(Math.round(income / items.length))}` : 'Randevu geldikçe artar', colors.mint],
      ['Çalışma süresi', formatMinutes(minutes), 'Randevuların toplamı', colors.sun],
    ]) + 24

    const columns = () => {
      for (const [label, x] of [['Saat', at.time], ['Müşteri', at.name], ['Hizmet', at.service], ['Telefon', at.phone]]) text(label, x, y, { size: 8.5, color: colors.soft })
      text('Ücret', at.price - 80, y, { size: 8.5, color: colors.soft, width: 80, align: 'right' })
      y += 18
      page.rule(y)
    }
    const nextPage = () => {
      doc.addPage()
      text(`${heading}, devamı`, margin, 40, { size: 11, face: 'Bold' })
      y = 70
      columns()
    }

    if (!items.length) {
      doc.roundedRect(margin, y, width, 74, 15).fill(colors.paper)
      text('Bu tarihte randevu bulunmuyor.', margin, y + 30, { size: 10, color: colors.soft, width, align: 'center' })
      return
    }

    columns()
    for (const item of items) {
      const name = wrap(item.customerName || '-', at.service - at.name - 14, { size: 10, face: 'Bold', most: 3 })
      const service = wrap(item.serviceName || '-', at.phone - at.service - 14, { size: 9, most: 3 })
      const note = item.customerNote ? wrap(item.customerNote, width - (at.name - margin) - 24, { size: 9 }) : []
      const tall = Math.max(name.length * 14, service.length * 13 + 13) + 20
      // A row and the first line of its note stay together; a long note may run on to the next page.
      if (y + tall + (note.length ? 20 : 0) > bottom) nextPage()

      doc.roundedRect(at.time, y + 9, 48, 24, 8).fill(tones[serviceNames.indexOf(item.serviceName) % tones.length])
      text(item.time || '-', at.time, y + 14, { size: 10.5, face: 'Bold', width: 48, align: 'center' })
      name.forEach((line, index) => text(line, at.name, y + 10 + index * 14, { size: 10, face: 'Bold' }))
      service.forEach((line, index) => text(line, at.service, y + 10 + index * 13, { size: 9 }))
      text(formatMinutes(getServiceMinutes(item.serviceTime)), at.service, y + 10 + service.length * 13, { size: 8.5, color: colors.soft })
      text(formatPhone(item.customerPhone), at.phone, y + 10, { size: 9 })
      text(item.servicePrice || '-', at.price - 80, y + 10, { size: 10, face: 'Bold', width: 80, align: 'right' })
      y += tall

      note.forEach((line, index) => {
        if (y + 16 > bottom) {
          nextPage()
          y += 10
        }
        if (!index) y -= 8
        text(line, at.name, y + (index ? 0 : 1), { size: 9, color: colors.soft })
        y += 14
      })
      if (note.length) y += 8
      page.rule(y)
    }
  })
}
