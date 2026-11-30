import { chromium } from 'playwright'
const browser = await chromium.launch({ headless: true })
const page = await browser.newPage({ viewport: { width: 1365, height: 900 } })
await page.goto('https://crm-grupomfparis.netlify.app', { waitUntil: 'networkidle', timeout: 60000 })
await page.locator('input[type=email]').fill('rafael@mfparis.com.br')
await page.locator('input[type=password]').fill('MFParis2024!')
await page.getByRole('button', { name: 'Entrar' }).click()
await page.waitForTimeout(9000)
console.log('logado:', !(await page.locator('input[type=email]').count()))
// vai para o funil
const funilBtn = page.locator('button:has-text("Funil"), a:has-text("Funil")').first()
if (await funilBtn.count()) { await funilBtn.click(); await page.waitForTimeout(6000) }
const bodyText = await page.locator('body').innerText()
console.log('D11 - caractere quebrado U+FFFD:', bodyText.includes('\uFFFD'))
const social = await page.evaluate(() => {
  let n = 0
  document.querySelectorAll('a[href*="instagram"], a[href*="facebook"], a[href*="linkedin"], a[href*="site"]').forEach(() => n++)
  return n
})
console.log('D6 - links sociais visiveis na tela do funil:', social)
await page.screenshot({ path: '_probe_lote_funil.png' })
await browser.close()
