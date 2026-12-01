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
const nav = (t) => page.evaluate((tt) => { const el = [...document.querySelectorAll('span,button,a')].find(e => e.innerText?.trim() === tt); el?.click() }, t)

// F.17 - Parâmetros
await nav('Parâmetros')
await page.waitForTimeout(6000)
const pt = await page.locator('body').innerText()
const i1 = pt.indexOf('Empresa de envio')
console.log('F17:', i1 >= 0 ? JSON.stringify(pt.slice(i1, i1 + 45)) : 'NAO ENCONTRADO')

// E - Aprovação
await nav('Aprovação de Pedidos')
await page.waitForTimeout(6000)
const badge = await page.evaluate(() => {
  const y = [...document.querySelectorAll('span')].find(e => e.className.includes('bg-yellow-400') && /^\d+$/.test(e.innerText.trim()))
  return y ? y.innerText.trim() : null
})
console.log('E - selo amarelo:', badge)
// abre historico e confere primeiros pedidos
await page.evaluate(() => { const el = [...document.querySelectorAll('button')].find(e => e.innerText.trim().startsWith('Histórico')); el?.click() })
await page.waitForTimeout(4000)
const ordem = await page.evaluate(() => {
  const nums = [...document.querySelectorAll('div')]
    .map(d => (d.innerText || '').match(/PED-\d{6}/)?.[0])
    .filter(Boolean)
  return [...new Set(nums)].slice(0, 4)
})
const primeiroComErro = await page.evaluate(() => {
  const cards = [...document.querySelectorAll('div')].filter(d => /PED-\d{6}/.test(d.innerText || '') && d.innerText.length < 3000)
  return cards.slice(0, 2).map(c => /rejeit|falha|Reenviar/i.test(c.innerText) ? 'com-falha' : 'sem-falha')
})
console.log('E - primeiros PEDs historico:', JSON.stringify(ordem), 'status:', JSON.stringify(primeiroComErro))

// D.10 - CSA amostra visita no funil
await nav('Funil Comercial')
await page.waitForTimeout(6000)
// buscar CSA
const buscaFunil = page.locator('input[placeholder*="Buscar"]').first()
if (await buscaFunil.count()) { await buscaFunil.fill('CSA'); await page.waitForTimeout(3000) }
const csaText = await page.evaluate(() => {
  const cards = [...document.querySelectorAll('div')].filter(d => /CSA/i.test(d.innerText || '') && d.innerText.length < 1200)
  return cards[0] ? cards[0].innerText.slice(0, 400) : null
})
console.log('D10 - card CSA:', csaText ? JSON.stringify(csaText) : 'nao visivel')
if (csaText) {
  console.log('D10 - tem Aguardando faturamento:', /Aguardando faturamento/i.test(csaText))
  console.log('D10 - tem Omie status:', /Omie:/i.test(csaText))
  console.log('D10 - tem Aguardando resultado:', /Aguardando resultado/i.test(csaText))
}
await browser.close()
