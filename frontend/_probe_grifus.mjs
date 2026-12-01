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
// Clientes view
await page.evaluate(() => { const el = [...document.querySelectorAll('span,button,a')].find(e => e.innerText?.trim() === 'Clientes'); el?.click() })
await page.waitForTimeout(5000)
// buscar grifus
const busca = page.locator('input[placeholder*="Buscar"], input[type="search"]').first()
if (await busca.count()) { await busca.fill('Grifus'); await page.waitForTimeout(3000) }
await page.locator('text=/GRIFUS ACAI/i').first().click({ force: true })
await page.waitForTimeout(6000)
const ft = await page.locator('body').innerText()
console.log('C4 - Linha do tempo presente:', ft.includes('Linha do tempo'))
// posição: linha do tempo deve estar na esquerda. checar ordem no DOM
const pos = await page.evaluate(() => {
  const els = [...document.querySelectorAll('h3')]
  const timeline = els.find(e => e.innerText.trim() === 'Linha do tempo')
  const redes = els.find(e => /Redes sociais/.test(e.innerText))
  const historico = [...document.querySelectorAll('button')].find(e => e.innerText.trim().startsWith('Histórico'))
  if (!timeline) return 'sem timeline'
  const tt = timeline.getBoundingClientRect()
  const rr = redes ? redes.getBoundingClientRect() : null
  const hh = historico ? historico.getBoundingClientRect() : null
  return JSON.stringify({
    timelineX: Math.round(tt.x), timelineY: Math.round(tt.y),
    redesX: rr ? Math.round(rr.x) : null, redesY: rr ? Math.round(rr.y) : null,
    historicoX: hh ? Math.round(hh.x) : null, historicoY: hh ? Math.round(hh.y) : null,
    timelineAbaixoRedes: rr ? tt.y > rr.y : null,
    timelineNaEsquerda: hh ? tt.x < hh.x : null,
  })
})
console.log('C4 - posicoes:', pos)
// C5: mudança de etapa de 23/11 ou similar — ver se "Mudança de etapa" aparece dentro da timeline e nao no historico
console.log('C5 - texto Mudança de etapa presente na pagina:', /Mudança de etapa/.test(ft))
const naTimeline = await page.evaluate(() => {
  const els = [...document.querySelectorAll('h3')]
  const timeline = els.find(e => e.innerText.trim() === 'Linha do tempo')
  if (!timeline) return null
  const box = timeline.closest('div[class*="rounded"]')
  return box ? /Mudança de etapa/.test(box.innerText) : null
})
console.log('C5 - Mudança de etapa dentro da Linha do tempo:', naTimeline)
// filtro "Mudança de etapa" no historico nao deve existir
const filtroEtapa = await page.evaluate(() => {
  return [...document.querySelectorAll('button')].some(e => e.innerText.trim() === 'Mudança de etapa' || e.innerText.trim() === 'Etapas')
})
console.log('C5 - filtro Mudança de etapa no Historico (deve ser false):', filtroEtapa)
await page.screenshot({ path: '_probe_grifus.png' })
await browser.close()
