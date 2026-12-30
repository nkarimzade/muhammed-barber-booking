import { colors, createPdf, formatDate, formatMinutes, margin, money } from './pdf-design.js'

const dayMonth = (date) => formatDate(date, { day: 'numeric', month: 'long' })

export function getWeekTitle({ from, to }) {
  return from.slice(0, 7) === to.slice(0, 7) ? `${Number(from.slice(8))} - ${dayMonth(to)}` : `${dayMonth(from)} - ${dayMonth(to)}`
}

/** The week on one page: what was earned, who came, the days and the services. */
export function createWeeklyReportPdf(report) {
  return createPdf(`${report.from} haftası`, (page) => {
    const { doc, width, text } = page
    const { previous } = report
    const change = previous?.income ? Math.round(((report.income - previous.income) / previous.income) * 100) : null
    const isRunning = report.upcomingCount > 0
    const note = !report.isComplete ? 'Bu haftanın eski randevuları silindiği için rapor eksik'
      : isRunning ? `Hafta sürüyor: ${report.upcomingCount} randevu daha var, ${money(report.upcomingIncome)} bekleniyor`
        : previous ? `Önceki hafta: ${previous.count} müşteri, ${money(previous.income)}` : formatDate(report.to, { year: 'numeric' })

    let y = page.head('Haftalık rapor', getWeekTitle(report), note)
    y = page.cards(y, [
      ['Kazanç', money(report.income), change === null || isRunning ? 'Gelen müşterilerden' : change === 0 ? 'Önceki haftayla aynı' : `Önceki haftadan %${Math.abs(change)} ${change > 0 ? 'fazla' : 'az'}`, colors.mint],
      ['Gelen müşteri', String(report.count), `${report.cancelled} iptal`, colors.coral],
      ['Müşteri başına', money(report.average), 'Ortalama kazanç', colors.sun],
      ['Çalışma süresi', formatMinutes(report.minutes), 'Randevuların toplamı', colors.ink],
    ]) + 30

    // Days: one bar each, its income above it.
    text('Günlere göre kazanç', margin, y, { size: 13, face: 'Bold' })
    y += 30
    const high = 118, each = width / 7, highest = Math.max(1, ...report.days.map((day) => day.income))
    report.days.forEach((day, index) => {
      const x = margin + index * each, tall = Math.max(day.income ? 6 : 2, (day.income / highest) * high), top = y + 16 + high - tall
      const best = report.bestDay?.date === day.date
      doc.roundedRect(x + each / 2 - 15, top, 30, tall, Math.min(6, tall / 2)).fill(day.income ? (best ? colors.strong : '#f8bfae') : colors.line)
      text(day.isClosed ? 'Kapalı' : day.income ? money(day.income) : '-', x, top - 15, { size: 8.5, face: best ? 'Bold' : 'Regular', color: day.income ? colors.ink : colors.soft, width: each, align: 'center' })
      text(formatDate(day.date, { weekday: 'long' }), x, y + high + 26, { size: 8.5, face: 'Medium', width: each, align: 'center' })
      text(`${formatDate(day.date, { day: 'numeric', month: 'short' })}, ${day.count} kişi`, x, y + high + 39, { size: 7.5, color: colors.soft, width: each, align: 'center' })
    })
    y += high + 20
    page.rule(y)
    y += 58

    // Services: the share of each in the week's income.
    text('Hizmetler', margin, y, { size: 13, face: 'Bold' })
    y += 28
    const rows = report.services.length > 7
      ? [...report.services.slice(0, 6), report.services.slice(6).reduce((rest, item) => ({ name: 'Diğer hizmetler', count: rest.count + item.count, income: rest.income + item.income }), { count: 0, income: 0 })]
      : report.services
    if (!rows.length) { text('Bu hafta tamamlanan randevu yok.', margin, y, { size: 10, color: colors.soft }); y += 26 }
    const most = Math.max(1, ...rows.map((row) => row.income))
    for (const row of rows) {
      page.wrap(row.name, 178, { size: 9.5, face: 'Medium', most: 1 }).forEach((line) => text(line, margin, y, { size: 9.5, face: 'Medium' }))
      doc.roundedRect(margin + 190, y + 3, 170, 8, 4).fill(colors.paper)
      if (row.income) doc.roundedRect(margin + 190, y + 3, Math.max(8, (row.income / most) * 170), 8, 4).fill(colors.mint)
      text(`${row.count} kişi`, margin + 374, y, { size: 9, color: colors.soft })
      text(money(row.income), margin + width - 90, y, { size: 9.5, face: 'Bold', width: 90, align: 'right' })
      y += 23
    }

    y += 16
    const facts = [
      report.bestDay && ['En kazançlı gün', formatDate(report.bestDay.date, { weekday: 'long', day: 'numeric', month: 'long' })],
      report.busiestHour && ['En yoğun saat', `${report.busiestHour.hour}, ${report.busiestHour.count} müşteri`],
      previous && ['Önceki hafta', `${previous.count} müşteri, ${money(previous.income)}`],
    ].filter(Boolean)
    if (facts.length) {
      doc.roundedRect(margin, y, width, 60, 15).fill(colors.paper)
      facts.forEach(([label, value], index) => {
        const x = margin + 16 + index * ((width - 16) / facts.length)
        text(label, x, y + 14, { size: 8.5, color: colors.soft })
        text(value, x, y + 29, { size: 10, face: 'Bold' })
      })
    }
  })
}
