import { VectorTile } from '@mapbox/vector-tile'
import Pbf from 'pbf'
import fs from 'node:fs'
const re = new RegExp(process.argv[2], 'i')
const seen = new Set()
for (const f of fs.readdirSync('scripts/.tilecache')) {
  const [, z, x, y] = f.match(/(\d+)_(\d+)_(\d+)/).map(Number)
  const t = new VectorTile(new Pbf(fs.readFileSync('scripts/.tilecache/' + f)))
  for (const ln of ['poi', 'place', 'water_name', 'transportation_name']) {
    const l = t.layers[ln]; if (!l) continue
    for (let i = 0; i < l.length; i++) {
      const ft = l.feature(i), p = ft.properties
      if (!p.name || !re.test(p.name)) continue
      const g = ft.toGeoJSON(x, y, z).geometry
      const c = g.type === 'Point' ? g.coordinates : g.coordinates.flat(3).slice(0, 2)
      const key = p.name + c.map(v => v.toFixed(3)).join()
      if (seen.has(key)) continue; seen.add(key)
      console.log(ln, p.class, p.subclass ?? '', `"${p.name}"`, c[1].toFixed(5), c[0].toFixed(5))
    }
  }
}
