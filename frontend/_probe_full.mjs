import { chromium } from 'playwright'
const browser = await chromium.launch({ headless: true })
const page = await browser.newPage({ viewport: { width: 1365, height: 900 } })
await page.goto('https://crm-grupomfparis.netlify.app', { waitUntil: 'networkidle', timeout: 60000 })
await page.locator('input[type=email]').fill('rafael@mfparis.com.br')
await page.locator('input[type=password]').fill('MFParis2024!')
await page.getByRole('button', { name: 'Entrar' }).click()
await page.waitForTimeout(9000)
// entrar no CRM se necessário
const crmBtn = page.locator('text=/CRM/i').first()
if (await crmBtn.count()) { await crmBtn.click().catch(() => {}); await page.waitForTimeout(5000) }
console.log('tela apos entrar:', (await page.locator('body').innerText()).slice(0, 200).replace(/\n+/g, ' | '))
// listar nav disponivel
const navs = await page.locator('nav a, nav button, [class*="sidebar"] a, [class*="sidebar"] button').evaluateAll(els => els.map(e => e.innerText.trim()).filter(Boolean).slice(0, 40))
console.log('nav:', JSON.stringify(navs))
await browser.close()
