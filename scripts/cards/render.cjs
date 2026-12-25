// Renders a card page to a JPEG: node scripts/cards/render.cjs <card.html> <out.jpg>
// Needs puppeteer-core and Chrome (CHROME env var, or the usual Windows path).
const path = require('path')
const puppeteer = require(process.env.PUPPETEER || 'puppeteer-core')
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe'
;(async () => {
  const [src, out] = process.argv.slice(2)
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox', '--disable-gpu'] })
  const page = await browser.newPage()
  await page.setViewport({ width: 1080, height: 1350, deviceScaleFactor: 1 })
  await page.goto('file:///' + path.resolve(src).replace(/\\/g, '/'), { waitUntil: 'networkidle0' })
  await page.evaluate(() => document.fonts.ready)
  await page.screenshot({ path: out, type: 'jpeg', quality: 92 })
  await browser.close()
})()
