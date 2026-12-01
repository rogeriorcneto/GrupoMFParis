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
  // procurar qualquer elemento com background-image dentro dos cards
  const comBg = []
  document.querySelectorAll('div[style*="background"], span[style*="background-image"], i, canvas').forEach(el => {
    const st = getComputedStyle(el)
    if (st.backgroundImage && st.backgroundImage !== 'none') {
      const card = el.closest('[class*="rounded"]')
      comBg.push(el.tagName + '|bg:' + st.backgroundImage.slice(0, 90) + '|txt:' + (el.innerText || '').slice(0, 30))
    }
  })
  // emojis/unicode no final dos cards: procurar spans vazios com conteudo de 1-2 chars
  const h4s = [...document.querySelectorAll('h4')].slice(0, 5).map(h => h.innerText.slice(0, 25))
  // procurar especificamente o glyph do instagram: elementos com aria-label ou title contendo insta
  const instaEls = [...document.querySelectorAll('[title*="nstagram"], [aria-label*="nstagram"]')].map(e => e.outerHTML.slice(0, 150))
  return JSON.stringify({ comBg: comBg.slice(0, 6), h4s, instaEls: instaEls.slice(0, 4) }, null, 1)
})
console.log(info)
await browser.close()
