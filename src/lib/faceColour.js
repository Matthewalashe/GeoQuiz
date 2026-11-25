// the same bright colours everywhere a person has no photo (Link up, event cards, event pages)
const COLOURS = ['#ff7a59', '#5b8def', '#2ecc8f', '#F5C518', '#c86bfa', '#ff5c8a']
export const faceColour = (name) => COLOURS[[...String(name || '?')].reduce((n, c) => n + c.charCodeAt(0), 0) % COLOURS.length]
export const faceInk = (name) => (faceColour(name) === '#F5C518' ? '#0f1419' : '#fff')
