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
 // linha que contém o label: sobe até o container com botões
 const btn=p.locator(`text=${label}`).first().locator('xpath=ancestor::div[.//button][1]').getByRole('button',{name:/Desativar|desativar/}).first()
 const n=await btn.count()
 console.log(aba,'botao desativar encontrado:',n)
 if(n){await btn.click();await p.waitForTimeout(3000)}
 await p.screenshot({path:`${OUT}/2-12-desativar-${aba.split(' ')[0]}.png`})
}
const {data:rows}=await sb.from('atividades').select('descricao').eq('tipo','store:parametros_listas').order('id',{ascending:false}).limit(1)
const st=rows?.[0]?JSON.parse(rows[0].descricao):null
const fun=(st?.listas?.funcao_vendedor||[]).find(o=>o.valor==='funcao_teste_homolog')
const vin=(st?.listas?.vinculo_vendedor||[]).find(o=>o.valor==='vinculo_teste_homolog')
console.log('2.12 desativar — funcao ativo:',fun?.ativo,'vinculo ativo:',vin?.ativo)
console.log(fun?.ativo===false&&vin?.ativo===false?'OK 2.12 completo':'FALHOU 2.12 desativar')
// ficha: verifica sumiram das opções novas
await p.getByRole('button').filter({hasText:'Equipe'}).first().evaluate(el=>el.click())
await p.waitForTimeout(3000)
await p.locator('text=Vendedor Não Definido Fictício').first().click();await p.waitForTimeout(2000)
await p.getByRole('button',{name:'Editar',exact:true}).first().click();await p.waitForTimeout(1000)
const aindaFun=await p.locator('select option',{hasText:'Função Teste Homolog'}).count()
const aindaVin=await p.locator('select option',{hasText:'Vínculo Teste Homolog'}).count()
await p.screenshot({path:`${OUT}/2-12-final-ficha.png`})
console.log('opcoes apos desativar — funcao:',aindaFun,'vinculo:',aindaVin,!aindaFun&&!aindaVin?'OK':'FALHOU')
await ctx.close();await b.close()
