// Shelved 2026-10-15 with FlyoverMode: the flying car and bird geometry from src/world/engine/models.js.

/**
 * Flying car: a rounded two-seater body with four ducted fans on outriggers.
 * Returns { body, fan, fans: [[x, y, z]] }: fans spin separately. Forward = +Z.
 */
export function flyingCarGeometry() {
  const W = 1.9, Y = 0xf5c518
  const ducts = [[1.75, 1.6], [-1.75, 1.6], [1.75, -1.6], [-1.75, -1.6]]
  const body = merge([
    profile([[-2.1, 0.45], [2.0, 0.45], [2.3, 0.85], [1.4, 1.15], [-1.9, 1.2], [-2.2, 0.95]], W, [0x0f1419, 0x26313b], { radius: [0.25, 0.3, 0.35, 0.2, 0.2, 0.2] }),
    profile([[-1.5, 1.12], [1.35, 1.12], [0.55, 1.75], [-1.05, 1.78]], W - 0.3, GLASS, { radius: 0.18, bevel: 0.05 }),
    box(W + 0.04, 0.12, 4.0, Y, [0, 0.82, 0]),
    ...ducts.map(([x, z]) => box(Math.abs(x) - 0.5, 0.14, 0.3, 0x2a2f36, [Math.sign(x) * (Math.abs(x) / 2 + 0.2), 0.95, z])),
    ...ducts.map(([x, z]) => part(new THREE.TorusGeometry(0.62, 0.11, 6, 18), Y, { pos: [x, 1.0, z], rot: [Math.PI / 2, 0, 0] })),
    ...ducts.map(([x, z]) => cyl(0.1, 0.12, 0.3, 8, 0x2a2f36, { pos: [x, 0.95, z] })),
    ...[[0.7, 1.2], [-0.7, 1.2], [0.7, -1.2], [-0.7, -1.2]].map(([x, z]) => cyl(0.05, 0.05, 0.45, 5, 0x2a2f36, { pos: [x, 0.22, z] })), // landing struts
    box(0.5, 0.06, 2.8, 0x2a2f36, [0.75, 0.02, 0]), box(0.5, 0.06, 2.8, 0x2a2f36, [-0.75, 0.02, 0]),
    headlight(0.6, 0.75, 2.28, 0.1), headlight(-0.6, 0.75, 2.28, 0.1),
    ball(0.06, 0x18e04a, { pos: [W / 2 + 0.05, 0.9, -1.9] }, 0), ball(0.06, 0xe0181a, { pos: [-W / 2 - 0.05, 0.9, -1.9] }, 0),
    driver(0.38, 1.0, 0.1, 0x0e8c6c),
  ])
  const fan = merge([
    box(1.1, 0.03, 0.12, 0x111418, [0, 0, 0]),
    box(0.12, 0.03, 1.1, 0x111418, [0, 0, 0]),
  ])
  return { body, fan, fans: ducts.map(([x, z]) => [x, 1.02, z]) }
}

/** A bird: two flapping-ready wings as one tiny mesh. */
export function birdGeometry() {
  return merge([
    ball(0.12, 0x2a2f36, { pos: [0, 0, 0], scale: [1, 0.8, 1.6] }, 0),
    box(0.9, 0.02, 0.22, 0x3a3f46, [0.45, 0.05, 0], [0, 0, 0.3]),
    box(0.9, 0.02, 0.22, 0x3a3f46, [-0.45, 0.05, 0], [0, 0, -0.3]),
  ])
}
