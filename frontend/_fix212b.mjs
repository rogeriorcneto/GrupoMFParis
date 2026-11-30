import { chromium } from '@playwright/test'
import { createClient } from '@supabase/supabase-js'
const OUT='C:/Users/Rogério/gm paris/evidencias'
const sb=createClient('https://vcealfrmmapptjzyhnhp.supabase.co','eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZjZWFsZnJtbWFwcHRqenlobmhwIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc5NTg4NTQ3OSwiZXhwIjoyMTExNDYxNDc5fQ.JMk6vR0El_4TUiusvHd2vO37tCxCUPbLJ1AorOnMz3E',{auth:{autoRefreshToken:false,persistSession:false}})
const b=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'})
const ctx=await b.newContext({viewport:{width:1280,height:800},recordVideo:{dir:OUT}})
const p=await ctx.newPage()
p.on('dialog',async d=>{await d.accept()})
await p.goto('https://crm-academia-homolog.netlify.app/')
await p.locator('input[type=email]').fill('gerente@homolog.test')
await p.locator('input[type=password]').fill('Homolog@2026')
await p.getByRole('button',{name:'Entrar'}).click()
await p.waitForSelector('text=Portal Empresarial',{timeout:60000})
await p.getByRole('button').filter({hasText:'CRM MF Paris'}).first().evaluate(el=>el.click())
await p.waitForTimeout(5000)
await p.getByRole('button').filter({hasText:'Parâmetros'}).first().evaluate(el=>el.click())
await p.waitForTimeout(4000)
for(const [aba,label] of [['Função do vendedor','Função Teste Homolog'],['Vínculo do vendedor','Vínculo Teste Homolog']]){
 await p.getByRole('button',{name:new RegExp(aba)}).first().click();await p.waitForTimeout(2000)
 const r=await p.evaluate(lbl=>{
  const spans=[...document.querySelectorAll('span')].filter(s=>s.textContent.trim()===lbl)
  if(!spans.length)return 'span nao achado'
  let el=spans[0]
  for(let i=0;i<12&&el;i++){
   el=el.parentElement
   if(!el)break
   const btns=[...el.querySelectorAll('button')].filter(b=>b.offsetParent!==null)
   const des=btns.find(b=>/desativar/i.test(b.textContent))
   if(des){des.click();return 'clicado'}
  }
  return 'botao nao achado'
 },label)
 console.log(aba,'->',r)
 await p.waitForTimeout(3000)
}
await p.screenshot({path:`${OUT}/2-12-desativar-final.png`})
const {data:rows}=await sb.from('atividades').select('descricao').eq('tipo','store:parametros_listas').order('id',{ascending:false}).limit(1)
const st=rows?.[0]?JSON.parse(rows[0].descricao):null
const fun=(st?.listas?.funcao_vendedor||[]).find(o=>o.valor==='funcao_teste_homolog')
const vin=(st?.listas?.vinculo_vendedor||[]).find(o=>o.valor==='vinculo_teste_homolog')
console.log('funcao ativo:',fun?.ativo,'| vinculo ativo:',vin?.ativo,fun?.ativo===false&&vin?.ativo===false?'| OK 2.12':'| FALHOU')
await ctx.close();await b.close()
