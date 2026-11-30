import { chromium } from 'playwright'
const browser = await chromium.launch({ headless: true })
const page = await browser.newPage({ viewport: { width: 1365, height: 900 } })
await page.goto('https://crm-grupomfparis.netlify.app', { waitUntil: 'networkidle', timeout: 60000 })
await page.locator('input[type=email]').fill('rafael@mfparis.com.br')
await page.locator('input[type=password]').fill('MFParis2024!')
await page.getByRole('button', { name: 'Entrar' }).click()
await page.waitForTimeout(9000)
const crmBtn = page.locator('text=/^CRM/').first()
if (await crmBtn.count()) { await crmBtn.click().catch(() => {}); await page.waitForTimeout(6000) }

// === E: Aprovação de Pedidos ===
await page.evaluate(() => { const el = [...document.querySelectorAll('span,button,a')].find(e => e.innerText?.trim() === 'Aprovação de Pedidos'); el?.click() })
await page.waitForTimeout(5000)
const badge = await page.evaluate(() => {
  const y = [...document.querySelectorAll('span')].find(e => e.className.includes('bg-yellow-400') && /^\d+$/.test(e.innerText.trim()))
  return y ? y.innerText.trim() : null
})
console.log('E - selo amarelo Historico:', badge)
// abrir historico e ver primeiros
await page.evaluate(() => { const el = [...document.querySelectorAll('button')].find(e => e.innerText?.trim().startsWith('Histórico')); el?.click() })
await page.waitForTimeout(3000)
const primeiros = await page.evaluate(() => {
  const cards = [...document.querySelectorAll('[class*="rounded"]')].filter(c => /PED-/.test(c.innerText || ''))
  return cards.slice(0, 3).map(c => (c.innerText.match(/PED-\d+/) || [])[0] + (c.innerText.includes('Reenviar') ? ' [com-reenvio]' : ''))
})
console.log('E - primeiros do historico:', JSON.stringify(primeiros))

// === F.17: Parâmetros ===
await page.evaluate(() => { const el = [...document.querySelectorAll('span,button,a')].find(e => e.innerText?.trim() === 'Parâmetros'); el?.click() })
await page.waitForTimeout(5000)
const pt = await page.locator('body').innerText()
const idx = pt.indexOf('Empresa de envio')
console.log('F17 - texto em Parametros:', idx >= 0 ? JSON.stringify(pt.slice(idx, idx + 60)) : 'NAO ENCONTRADO')

// === C: ficha Grifus ===
await page.evaluate(() => { const el = [...document.querySelectorAll('span,button,a')].find(e => e.innerText?.trim() === 'Funil Comercial'); el?.click() })
await page.waitForTimeout(5000)
const card = page.locator('text=/GRIFUS/i').first()
if (await card.count()) {
  await card.click()
  await page.waitForTimeout(5000)
  const ft = await page.locator('body').innerText()
  console.log('C - Linha do tempo presente:', ft.includes('Linha do tempo'))
  console.log('C - Mudanca de etapa na timeline:', /Mudança de etapa/.test(ft))
  await page.screenshot({ path: '_probe_grifus.png', fullPage: false })
} else console.log('C - card Grifus nao visivel no funil')
await browser.close()
