export const timeSlots = [
  '10:00',
  '10:30',
  '11:00',
  '11:30',
  '12:00',
  '12:30',
  '13:00',
  '13:30',
  '14:00',
  '14:30',
  '15:00',
  '15:30',
  '16:00',
  '16:30',
  '17:00',
  '17:30',
  '18:00',
  '18:30',
  '19:00',
  '19:30',
  '20:00',
  '20:30',
]

export const slotMinutes = 30

// A service may run this many minutes past a slot boundary before the next slot
// is closed too: 35 dk still takes one slot, 55-65 dk two, 75 dk three.
export const overrunToleranceMinutes = 5

// Reads service durations as the admin types them: "55 dk", "1 saat", "1 saat 15 dk", "90".
export function getServiceMinutes(serviceTime) {
  const text = String(serviceTime || '').toLowerCase()
  const hours = text.match(/(\d+(?:[.,]\d+)?)\s*(?:saat|sa\b)/)
  const minutes = text.match(/(\d+)\s*(?:dk|dak|min)/)
  let total = (hours ? Number(hours[1].replace(',', '.')) * 60 : 0) + (minutes ? Number(minutes[1]) : 0)

  if (!hours && !minutes) {
    const bare = text.match(/\d+/)
    total = bare ? Number(bare[0]) : 0
  }

  return total > 0 ? total : slotMinutes
}

export function getSlotCount(serviceTime) {
  return Math.max(1, Math.ceil((getServiceMinutes(serviceTime) - overrunToleranceMinutes) / slotMinutes))
}

// Every slot an appointment starting at `time` keeps busy, the start included.
export function getOccupiedTimes(time, serviceTime) {
  const start = timeSlots.indexOf(time)

  if (start === -1) {
    return time ? [time] : []
  }

  return timeSlots.slice(start, start + getSlotCount(serviceTime))
}

export function getBookedTimes(appointments) {
  return new Set(
    appointments
      .filter((appointment) => appointment.status === 'booked')
      .flatMap((appointment) => getOccupiedTimes(appointment.time, appointment.serviceTime)),
  )
}

// Returns null when the service fits, otherwise why it does not:
// 'booked' / 'blocked' for the start slot itself, 'overlap' when a later slot it needs is taken.
export function findBookingConflict({ time, serviceTime }, appointments, blockedTimes = []) {
  const booked = getBookedTimes(appointments)
  const blocked = new Set(blockedTimes)

  for (const [index, slot] of getOccupiedTimes(time, serviceTime).entries()) {
    if (booked.has(slot)) return index === 0 ? 'booked' : 'overlap'
    if (blocked.has(slot)) return index === 0 ? 'blocked' : 'overlap'
  }

  return null
}

export const bookingConflictMessages = {
  booked: 'Bu saat dolu. Lütfen başka bir saat seçin.',
  blocked: 'Bu saat randevuya kapalı.',
  overlap: 'Seçtiğin işlem bu saate sığmıyor, sonraki saat dolu. Lütfen başka bir saat seçin.',
}
