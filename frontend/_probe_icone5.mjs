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
await page.waitForTimeout(8000)
const info = await page.evaluate(() => {
  const h4 = [...document.querySelectorAll('h4')].find(h => /DE GELADOS/.test(h.innerText || ''))
  if (!h4) {
    return 'card nao achado. h4s amostra: ' + [...document.querySelectorAll('h4')].slice(0, 8).map(h => h.innerText.slice(0, 20)).join(' | ')
  }
  let el = h4
  for (let i = 0; i < 8 && el.parentElement; i++) {
    el = el.parentElement
    if (el.getAttribute('draggable') === 'true') break
  }
  return 'CARD HTML:\n' + el.outerHTML.slice(-2500)
})
console.log(info)
await browser.close()
