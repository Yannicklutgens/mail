const UNITS = ["B", "KB", "MB", "GB", "TB"]

export function formatBytes(bytes: number): string {
  let value = bytes
  let unit = 0
  while(value >= 1024 && unit < UNITS.length - 1) {
    value /= 1024
    unit++
  }
  return `${value < 10 && unit > 0 ? value.toFixed(1) : Math.round(value)} ${UNITS[unit]}`
}

/** "3d 4h", "5h 12m", "8m": rough duration between now and a date, in either direction. */
export function formatDuration(from: Date, to: Date = new Date()): string {
  const minutes = Math.max(0, Math.floor(Math.abs(to.getTime() - from.getTime()) / 60_000))
  const days = Math.floor(minutes / 1440)
  const hours = Math.floor((minutes % 1440) / 60)
  if(days > 0) return `${days}d ${hours}h`
  if(hours > 0) return `${hours}h ${minutes % 60}m`
  return `${minutes}m`
}
