function pad(num) {
  return String(num).padStart(2, '0')
}

function formatDuration(seconds) {
  seconds = Math.max(0, Math.floor(seconds || 0))
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = seconds % 60
  if (h > 0) return `${h}小时${pad(m)}分${pad(s)}秒`
  if (m > 0) return `${m}分${pad(s)}秒`
  return `${s}秒`
}

function formatDate(ts) {
  if (!ts) return '-'
  const d = new Date(ts)
  const y = d.getFullYear()
  const m = pad(d.getMonth() + 1)
  const day = pad(d.getDate())
  const hh = pad(d.getHours())
  const mm = pad(d.getMinutes())
  return `${y}-${m}-${day} ${hh}:${mm}`
}

module.exports = {
  formatDuration,
  formatDate
}
