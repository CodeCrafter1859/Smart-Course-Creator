/** Date-only arithmetic uses UTC so DST and browser timezones cannot change a day. */
export function dateKey(date: Date) {
  return date.toISOString().slice(0, 10)
}

export function parseDate(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null
  const date = new Date(`${value}T12:00:00Z`)
  return Number.isFinite(date.getTime()) && dateKey(date) === value ? date : null
}

export function shiftMonth(date: Date, offset: number) {
  const result = new Date(date)
  result.setUTCDate(1)
  result.setUTCMonth(result.getUTCMonth() + offset)
  const end = new Date(result)
  end.setUTCMonth(end.getUTCMonth() + 1, 0)
  result.setUTCDate(Math.min(date.getUTCDate(), end.getUTCDate()))
  return result
}
