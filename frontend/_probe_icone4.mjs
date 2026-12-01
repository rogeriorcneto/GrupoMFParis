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
// buscar GELADOS
const buscaFunil = page.locator('input[placeholder*="uscar"]').first()
if (await buscaFunil.count()) { await buscaFunil.fill('GELADOS'); await page.waitForTimeout(4000) }
const info = await page.evaluate(() => {
  const h4 = [...document.querySelectorAll('h4')].find(h => /GELADOS/.test(h.innerText || ''))
  if (!h4) return 'card nao achado'
  const card = h4.closest('div[class*="rounded"], div[class*="group"]')?.parentElement || h4.parentElement.parentElement
  // achar o container principal do card: subir ate elemento com h4 + varios filhos
  let el = h4
  for (let i = 0; i < 6 && el.parentElement; i++) {
    el = el.parentElement
    if ((el.innerText || '').includes('Na etapa')) break
  }
  return el.outerHTML.slice(0, 3000)
})
console.log(info)
await browser.close()
