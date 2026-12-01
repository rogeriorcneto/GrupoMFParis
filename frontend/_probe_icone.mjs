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
await page.waitForTimeout(6000)
// achar card com LEITE EM PÓ e inspecionar o que vem depois da tag de produto
const info = await page.evaluate(() => {
  const chips = [...document.querySelectorAll('span')].filter(e => /LEITE EM P.{0,4}INTE/i.test(e.innerText || '') && e.innerText.length < 40)
  if (!chips.length) return 'chip nao achado'
  const chip = chips[0]
  const parent = chip.closest('div')
  const cardEl = chip.closest('[draggable]') || chip.closest('div[class*="rounded"]')
  // listar todos os irmaos seguintes dentro do card
  const out = []
  let node = parent?.nextElementSibling
  let i = 0
  while (node && i < 4) { out.push(node.tagName + '::' + (node.innerHTML || '').slice(0, 300)); node = node.nextElementSibling; i++ }
  // tambem dentro do proprio container dos chips, apos os spans
  const imgs = cardEl ? [...cardEl.querySelectorAll('img,svg')].map(el => el.tagName + '|' + (el.getAttribute('src') || el.getAttribute('class') || '').slice(0, 80) + '|parent:' + (el.parentElement?.innerText || '').slice(0, 40)) : []
  return JSON.stringify({ siblings: out, imgs: imgs.slice(0, 10) }, null, 1)
})
console.log(info)
await browser.close()
