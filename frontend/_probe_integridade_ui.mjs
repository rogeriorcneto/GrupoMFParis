import { chromium } from 'playwright'
const browser=await chromium.launch({headless:true})
const page=await browser.newPage({viewport:{width:390,height:844}})
await page.goto('https://crm-grupomfparis.netlify.app',{waitUntil:'networkidle',timeout:60000})
await page.locator('input[type=email]').fill('rafael@mfparis.com.br')
await page.locator('input[type=password]').fill('MFParis2024!')
await page.getByRole('button',{name:'Entrar'}).click()
await page.waitForSelector('text=Portal Empresarial',{timeout:30000})
await page.locator('button').filter({hasText:'CRM MF Paris'}).first().evaluate(el=>el.click())
await page.waitForSelector('text=Dashboard',{timeout:30000})
await page.waitForTimeout(4000)
await page.locator('nav button').filter({hasText:'Aprovação de Pedidos'}).first().evaluate(el=>el.click())
await page.waitForTimeout(5000)
const res=await page.evaluate(()=>{
 function inspect(numero){
  const xr=document.evaluate(`//span[contains(text(),'${numero}')]/ancestor::div[contains(@class,'rounded-2xl')][1]`,document,null,XPathResult.FIRST_ORDERED_NODE_TYPE,null).singleNodeValue
  if(!xr)return {encontrou:false}
  const btn=[...xr.querySelectorAll('button')].find(b=>b.textContent?.includes('Aprovar pedido'))
  return {
   encontrou:true,
   aviso:xr.textContent.includes('Aprovação bloqueada por integridade'),
   semItens:xr.textContent.includes('Pedido sem itens'),
   botaoExiste:!!btn,
   botaoDesabilitado:btn?btn.disabled:null,
   texto:xr.textContent.slice(0,700)
  }
 }
 return {p1112:inspect('PED-385604'),p1122:inspect('PED-165193'),p1123:inspect('PED-365854'),p1124:inspect('PED-476434')}
})
console.log(JSON.stringify(res,null,2))
await page.screenshot({path:'_probe_integridade_ui.png',fullPage:true})
await browser.close()
