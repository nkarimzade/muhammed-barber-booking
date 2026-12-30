import PDFDocument from 'pdfkit'
import { fileURLToPath } from 'node:url'

// The look the PDFs share with the panel: ink, three bright cards, Poppins.
export const colors = { ink: '#201e3c', soft: '#625f7c', line: '#e4e5ef', paper: '#f3f4f9', coral: '#ff9276', mint: '#6ddcbd', sun: '#ffd35e', strong: '#f2603c' }
export const margin = 40

const font = (name) => fileURLToPath(new URL(`./fonts/Poppins-${name}.ttf`, import.meta.url))
const zone = { timeZone: 'Europe/Istanbul' }

export const formatDate = (date, options) => new Date(`${date}T12:00:00+03:00`).toLocaleDateString('tr-TR', { ...zone, ...options })
export const money = (value) => `${value.toLocaleString('tr-TR')} TL`
export function formatMinutes(minutes) {
  const hour = Math.floor(minutes / 60)
  return [hour && `${hour} sa`, minutes % 60 && `${minutes % 60} dk`].filter(Boolean).join(' ') || '0 dk'
}

/** Makes a PDF: `draw(page)` fills it, then every page gets its footer. */
export function createPdf(title, draw) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 0, bufferPages: true, info: { Title: `Muhammed Barber - ${title}`, Author: 'Muhammed Barber' } })
    const buffers = []
    doc.on('data', (chunk) => buffers.push(chunk))
    doc.on('end', () => resolve(Buffer.concat(buffers)))
    doc.on('error', reject)
    doc.registerFont('Regular', font('Regular'))
    doc.registerFont('Medium', font('Medium'))
    doc.registerFont('Bold', font('SemiBold'))

    const width = doc.page.width - margin * 2
    const page = { doc, width, bottom: doc.page.height - 62 }

    page.text = (value, x, y, { size = 9, face = 'Regular', color = colors.ink, ...options } = {}) =>
      doc.font(face).fontSize(size).fillColor(color).text(String(value), x, y, { lineBreak: false, ...options })

    // Breaks a text into lines; a word longer than the line is cut.
    page.wrap = (value, available, { size = 9, face = 'Regular', most = Infinity } = {}) => {
      doc.font(face).fontSize(size)
      const result = []
      for (const paragraph of String(value || '').split(/\r?\n/)) {
        let line = ''
        for (const character of paragraph) {
          if (line && doc.widthOfString(line + character) > available) {
            const space = line.lastIndexOf(' ')
            result.push(space > 0 ? line.slice(0, space) : line)
            line = space > 0 ? line.slice(space + 1) : ''
          }
          line += character
        }
        result.push(line.trim())
      }
      if (result.length <= most) return result
      return [...result.slice(0, most - 1), `${result[most - 1].slice(0, -1).trimEnd()}…`]
    }

    // The mark, the shop's name and what the paper is.
    page.head = (kind, heading, note) => {
      doc.roundedRect(margin, 36, 36, 36, 11).fill(colors.ink)
      doc.save().translate(margin + 6, 42).scale(24 / 64)
      doc.path('M5 50V14h8l8 17 8-17h7v36h-7V27l-5.5 13h-5L12 27v23z').fill('#ffffff')
      doc.path('M33 17.5h13.5a6.25 6.25 0 0 1 0 12.5H33M33 30h15a8.25 8.25 0 0 1 0 16.5H33').lineWidth(7).stroke('#ffffff')
      doc.path('M31.5 3h2v12h-2zM31.5 49h2v12h-2z').fill('#ffffff')
      doc.restore()
      page.text('Muhammed Barber', margin + 47, 40, { size: 11, face: 'Bold' })
      page.text(kind, margin + 47, 55, { size: 9, color: colors.soft })
      page.text(heading, margin, 94, { size: 23, face: 'Bold', characterSpacing: -0.4 })
      page.text(note, margin, 127, { size: 10, color: colors.soft })
      return 158
    }

    /** Cards side by side: [label, figure, note, colour]. */
    page.cards = (y, cards) => {
      const gap = 10, each = (width - gap * (cards.length - 1)) / cards.length
      cards.forEach(([label, figure, note, color], index) => {
        const x = margin + index * (each + gap), onInk = color === colors.ink
        doc.roundedRect(x, y, each, 88, 15).fill(color)
        page.text(label, x + 14, y + 13, { size: 9, face: 'Medium', color: onInk ? '#c9c7dc' : colors.ink })
        let size = 20
        while (size > 10 && doc.font('Bold').fontSize(size).widthOfString(figure) > each - 28) size -= 1
        page.text(figure, x + 14, y + 31 + (20 - size) / 2, { size, face: 'Bold', color: onInk ? colors.sun : colors.ink, characterSpacing: -0.3 })
        page.wrap(note, each - 24, { size: 8, most: 1 }).forEach((line) => page.text(line, x + 14, y + 63, { size: 8, color: onInk ? '#c9c7dc' : colors.ink }))
      })
      return y + 88
    }

    page.rule = (y) => doc.moveTo(margin, y).lineTo(margin + width, y).lineWidth(0.7).strokeColor(colors.line).stroke()

    try {
      draw(page)
      const range = doc.bufferedPageRange()
      const printed = new Date().toLocaleString('tr-TR', { ...zone, day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })
      for (let index = 0; index < range.count; index++) {
        doc.switchToPage(index)
        page.text(`${printed} tarihinde hazırlandı`, margin, doc.page.height - 40, { size: 8, color: colors.soft })
        page.text(`${index + 1} / ${range.count}`, margin, doc.page.height - 40, { size: 8, color: colors.soft, width, align: 'right' })
      }
      doc.end()
    } catch (error) {
      reject(error)
    }
  })
}
