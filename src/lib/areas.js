/**
 * Rough centre points of Lagos neighbourhoods (and nearby towns), so a shop that only gave its
 * area ("Yaba", "Ojo Lagos") can still be found by "near me". Only for sorting and filtering by
 * distance: never shown as the shop's location. About a kilometre out at most.
 */
const AREAS = {
  'victoria island': [6.4281, 3.4219], 'lekki phase 1': [6.4478, 3.4723], 'lekki': [6.4433, 3.4880], 'ikoyi': [6.4500, 3.4333],
  'lagos island': [6.4541, 3.3947], 'onikan': [6.4447, 3.4022], 'obalende': [6.4510, 3.4050], 'oniru': [6.4300, 3.4500],
  'ajah': [6.4667, 3.5667], 'sangotedo': [6.4700, 3.6300], 'awoyaya': [6.4650, 3.6920], 'bogije': [6.4430, 3.6680], 'chevron': [6.4380, 3.5300],
  'ikota': [6.4430, 3.5450], 'ibeju': [6.4600, 3.8000], 'epe': [6.5841, 3.9834],
  'yaba': [6.5095, 3.3711], 'university of lagos': [6.5158, 3.3896], 'unilag': [6.5158, 3.3896], 'akoka': [6.5250, 3.3890],
  'ebute metta': [6.4850, 3.3800], 'surulere': [6.4969, 3.3542], 'ojuelegba': [6.5090, 3.3640], 'mushin': [6.5333, 3.3500],
  'onipanu': [6.5400, 3.3640], 'ilupeju': [6.5530, 3.3570], 'anthony': [6.5660, 3.3690], 'maryland': [6.5711, 3.3678],
  'gbagada': [6.5544, 3.3873], 'ikorodu road': [6.5550, 3.3700], 'oshodi': [6.5550, 3.3436], 'isolo': [6.5350, 3.3200],
  'ejigbo': [6.5600, 3.3000], 'okota': [6.5050, 3.3100], 'festac': [6.4667, 3.2833], 'amuwo': [6.4700, 3.3000], 'apapa': [6.4489, 3.3589],
  'ajegunle': [6.4600, 3.3300], 'ojo': [6.4667, 3.1833], 'okoko': [6.4800, 3.1900], 'igando': [6.5550, 3.2400], 'ikotun': [6.5500, 3.2667],
  'badagry': [6.4150, 2.8813], 'agbara': [6.5100, 3.0900],
  'ikeja': [6.6018, 3.3515], 'alausa': [6.6160, 3.3580], 'oregun': [6.5980, 3.3650], 'opebi': [6.5900, 3.3600], 'allen': [6.6000, 3.3550],
  'ogba': [6.6292, 3.3392], 'agege': [6.6180, 3.3209], 'akowonjo': [6.6070, 3.2990], 'egbeda': [6.5917, 3.2917], 'ipaja': [6.6100, 3.2600],
  'abule egba': [6.6460, 3.3020], 'alimosho': [6.6100, 3.2500], 'ojodu': [6.6450, 3.3750], 'magodo': [6.6177, 3.3906],
  'ketu': [6.5967, 3.3897], 'ojota': [6.5847, 3.3792], 'ogudu': [6.5750, 3.3950], 'ikorodu': [6.6194, 3.5105],
  'magboro': [6.7100, 3.4000], 'otta': [6.6800, 3.2300], 'ota': [6.6800, 3.2300], 'abeokuta': [7.1475, 3.3619], 'ijebu ode': [6.8194, 3.9173],
  'lugbe': [8.9800, 7.3700], 'abuja': [9.0765, 7.3986],
}
const KEYS = Object.keys(AREAS).sort((a, b) => b.length - a.length)
const norm = (s) => ` ${String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ')} `

/** The rough centre of where a listing is, from its area (or failing that, its address). */
export function areaPoint(l) {
  for (const text of [l.area, l.address]) {
    const t = norm(text)
    let best = null
    for (const k of KEYS) {
      const i = t.indexOf(` ${k} `)
      if (i >= 0 && (best == null || i < best.i)) best = { i, k }
    }
    if (best) return AREAS[best.k]
  }
  return null
}

/** The neighbourhood name to show ("Yaba"), from the area text. */
export function areaName(s) {
  const first = String(s || '').split(/[,(]/)[0].replace(/\s+lagos(\s+state)?\s*$/i, '').replace(/^lagos\s+/i, '').trim()
  if (!first || /nationwide|mainland|nigeria|delivery|states?$/i.test(first)) return ''
  return first.replace(/\b\w/g, (c) => c.toUpperCase()).replace(/\bOf\b/g, 'of')
}
