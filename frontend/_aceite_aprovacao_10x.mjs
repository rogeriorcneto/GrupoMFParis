import { chromium } from 'playwright'
const browser=await chromium.launch({headless:true})
const page=await browser.newPage({viewport:{width:1365,height:900}})
const results=[]
function countFor(text,numero){
 const idx=text.indexOf(numero)
 if(idx<0)return null
 const trecho=text.slice(idx,idx+1400)
 const m=trecho.match(/(\d+) produto\(s\)/)
 return m?Number(m[1]):null
}
async function login(){
 await page.goto('https://crm-grupomfparis.netlify.app',{waitUntil:'networkidle',timeout:60000})
 await page.locator('input[type=email]').fill('rafael@mfparis.com.br')
 await page.locator('input[type=password]').fill('MFParis2024!')
 await page.getByRole('button',{name:'Entrar'}).click()
 await page.waitForSelector('text=Portal Empresarial',{timeout:30000})
 await page.locator('button').filter({hasText:'CRM MF Paris'}).first().evaluate(el=>el.click())
 await page.waitForSelector('text=Dashboard',{timeout:30000})
 await page.waitForTimeout(6000)
}
async function nav(label){
 await page.locator('nav button').filter({hasText:label}).first().evaluate(el=>el.click())
 await page.waitForTimeout(3500)
}
await login()
for(let i=1;i<=10;i++){
 await nav('Dashboard')
 await nav('Aprovação de Pedidos')
 const text=await page.locator('body').innerText()
 const counts={
  'PED-385604':countFor(text,'PED-385604'),
  'PED-165193':countFor(text,'PED-165193'),
  'PED-365854':countFor(text,'PED-365854'),
  'PED-476434':countFor(text,'PED-476434'),
 }
 const aguardando=/Aguardando\s*\n\s*4/.test(text)||/4 pedido\(s\) aguardando/.test(text)
 const erro=/erro ao carregar|falha ao carregar|não foi possível/i.test(text)
 results.push({rodada:i,counts,aguardando,erro})
 console.log('rodada',i,JSON.stringify(counts),'aguardando',aguardando,'erro',erro)
}
await page.screenshot({path:'_aceite_aprovacao_final.png',fullPage:true})
console.log('RESUMO',JSON.stringify(results))
await browser.close()
