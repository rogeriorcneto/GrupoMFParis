import { chromium } from 'playwright'
const browser = await chromium.launch({ headless: true })
const page = await browser.newPage({ viewport: { width: 1365, height: 900 } })
await page.goto('https://crm-grupomfparis.netlify.app', { waitUntil: 'networkidle', timeout: 60000 })
await page.locator('input[type=email]').fill('rafael@mfparis.com.br')
await page.locator('input[type=password]').fill('MFParis2024!')
await page.getByRole('button', { name: 'Entrar' }).click()
await page.waitForTimeout(9000)
// Aprovação de pedidos
const aprovBtn = page.locator('button:has-text("Aprova"), a:has-text("Aprova")').first()
if (await aprovBtn.count()) { await aprovBtn.click(); await page.waitForTimeout(5000) }
const t1 = await page.locator('body').innerText()
const histIdx = t1.indexOf('Histórico')
console.log('E - trecho aba Historico:', JSON.stringify(t1.slice(Math.max(0, histIdx - 40), histIdx + 60)))
// badge amarelo?
const badge = await page.evaluate(() => {
  const els = [...document.querySelectorAll('span')]
  const y = els.find(e => e.className.includes('bg-yellow-400') && /^\d+$/.test(e.innerText.trim()))
  return y ? y.innerText.trim() : null
})
console.log('E - selo amarelo na aba Historico:', badge)
await page.screenshot({ path: '_probe_aprov.png' })
// Ficha Grifus: abrir funil, buscar cliente
await browser.close()
