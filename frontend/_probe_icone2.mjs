import { chromium } from 'playwright'
const browser = await chromium.launch({ headless: true })
const page = await browser.newPage({ viewport: { width: 1365, height: 900 } })
await page.goto('https://crm-grupomfparis.netlify.app', { waitUntil: 'networkidle', timeout: 60000 })
await page.locator('input[type=email]').fill('rafael@mfparis.com.br')
await page.locator('input[type=password]').fill('MFParis2024!')
await page.getByRole('button', { name: 'Entrar' }).click()
await page.waitForTimeout(9000)
const crmBtn = page.locator('text=/^CRM/').first()
if (await crmBtn.count()) { await crmBtn.click().catch(() => {}); await page.waitForTimeout(5000) }
await page.evaluate(() => { const el = [...document.querySelectorAll('span,button,a')].find(e => e.innerText?.trim() === 'Funil Comercial'); el?.click() })
await page.waitForTimeout(7000)
const info = await page.evaluate(() => {
  // inspecionar cards arrastaveis: procurar imgs e svgs "soltos" no final do card
  const cards = [...document.querySelectorAll('[draggable="true"]')]
  const achados = []
  for (const card of cards.slice(0, 30)) {
    const imgs = [...card.querySelectorAll('img')]
    const svgsSoltos = [...card.querySelectorAll('svg')].filter(s => {
      const p = s.parentElement
      return p && !/botao|button/i.test(p.tagName) && (p.innerText || '').trim().length === 0
    })
    if (imgs.length || svgsSoltos.length) {
      achados.push({
        cliente: (card.querySelector('h4')?.innerText || '').slice(0, 30),
        imgs: imgs.map(i => (i.getAttribute('src') || '').slice(0, 90) + ' alt=' + (i.alt || '')),
        svgInfo: svgsSoltos.map(s => (s.getAttribute('class') || '').slice(0, 60) + '|outer:' + s.outerHTML.slice(0, 150)),
      })
    }
  }
  // tambem procurar qualquer elemento com classe/estilo de instagram ou url de icone
  const allImgs = [...document.querySelectorAll('[draggable="true"] img')].map(i => i.src.slice(0, 100))
  return JSON.stringify({ totalCards: cards.length, achados: achados.slice(0, 4), allImgs: [...new Set(allImgs)].slice(0, 8) }, null, 1)
})
console.log(info)
await browser.close()
