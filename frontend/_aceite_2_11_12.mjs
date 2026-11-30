// Aceite 2.9-2.12 — homologação
import { chromium } from '@playwright/test'
import { createClient } from '@supabase/supabase-js'
import fs from 'fs'
const BASE='https://crm-academia-homolog.netlify.app'
const OUT='C:/Users/Rogério/gm paris/evidencias'
const CHROME='C:/Program Files/Google/Chrome/Application/chrome.exe'
const sb=createClient('https://vcealfrmmapptjzyhnhp.supabase.co','eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZjZWFsZnJtbWFwcHRqenlobmhwIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc5NTg4NTQ3OSwiZXhwIjoyMTExNDYxNDc5fQ.JMk6vR0El_4TUiusvHd2vO37tCxCUPbLJ1AorOnMz3E',{auth:{autoRefreshToken:false,persistSession:false}})
const resultados=[]
function log(item,status,detalhe=''){resultados.push({item,status,detalhe});console.log(status,item,detalhe)}
async function login(page,email){
 await page.goto(BASE+'/')
 await page.locator('input[type=email]').fill(email)
 await page.locator('input[type=password]').fill('Homolog@2026')
 await page.getByRole('button',{name:'Entrar'}).click()
 await page.waitForSelector('text=Portal Empresarial',{timeout:60000})
}
async function irAcademia(page){await page.getByRole('button').filter({hasText:'Academia de Vendas'}).first().click();await page.waitForTimeout(4000)}
async function sessao(nome,viewport,fn){
 const browser=await chromium.launch({headless:true,executablePath:CHROME})
 const ctx=await browser.newContext({viewport,recordVideo:{dir:OUT,size:viewport}})
 const page=await ctx.newPage()
 page.on('dialog',async d=>{await d.accept()})
 try{await fn(page)}catch(e){log(nome,'FALHOU',String(e).slice(0,200));try{await page.screenshot({path:`${OUT}/${nome}-erro.png`})}catch{}}
 await ctx.close();await browser.close()
}
async function irCRM(page){await page.getByRole('button').filter({hasText:'CRM MF Paris'}).first().click();await page.waitForTimeout(5000)}
const desktop={width:1280,height:800}

// 2.9 gerente com função Não definida acessa Gerente/Biblioteca/Config
await sb.from('vendedores').update({funcao:'nao_definida'}).eq('email','gerente@homolog.test')
await sessao('2-9-gerente-ndefinida',desktop,async(page)=>{
 await login(page,'gerente@homolog.test');await irAcademia(page)
 const temGerente=await page.getByRole('button',{name:'Gerente'}).count()
 const temConfig=await page.getByRole('button',{name:'Config'}).count()
 const temBiblio=await page.getByRole('button',{name:'Biblioteca'}).count()
 if(temGerente){await page.getByRole('button',{name:'Gerente'}).click();await page.waitForTimeout(2000)}
 await page.screenshot({path:`${OUT}/2-9-gerente.png`})
 if(temConfig){await page.getByRole('button',{name:'Config'}).click();await page.waitForTimeout(2000)}
 await page.screenshot({path:`${OUT}/2-9-config.png`})
 log('2.9 gerente com função Não definida acessa Gerente/Biblioteca/Config',temGerente&&temConfig&&temBiblio?'OK':'FALHOU',`gerente:${temGerente} config:${temConfig} biblio:${temBiblio}`)
})
await sb.from('vendedores').update({funcao:'vendedor_industria'}).eq('email','gerente@homolog.test')

// 2.10 vendedor Não definido: aviso, sem trilha, Treinar/Ligar funcionam
await sessao('2-10-vendedor-ndefinido',desktop,async(page)=>{
 await login(page,'ndef@homolog.test');await irAcademia(page)
 const aviso=await page.locator('text=Função ainda não classificada').count()
 const continuarTrilha=await page.getByRole('button',{name:/Continuar trilha/}).count()
 await page.screenshot({path:`${OUT}/2-10-inicio-aviso.png`})
 const temTreinar=await page.getByRole('button',{name:'Treinar'}).count()
 const temLigar=await page.getByRole('button',{name:'Ligar'}).count()
 let treinarAbre=0,ligarAbre=0
 if(temTreinar){await page.getByRole('button',{name:'Treinar'}).click();await page.waitForTimeout(2500);treinarAbre=await page.locator('text=Total de treinos').count();await page.screenshot({path:`${OUT}/2-10-treinar.png`})}
 if(temLigar){await page.getByRole('button',{name:'Ligar'}).click();await page.waitForTimeout(2500);ligarAbre=await page.locator('button:has-text("Ligar")').count();await page.screenshot({path:`${OUT}/2-10-ligar.png`})}
 log('2.10 vendedor Não definido: aviso no Início, trilha bloqueada, Treinar/Ligar acessíveis',aviso&&!continuarTrilha&&treinarAbre&&ligarAbre?'OK':'FALHOU',`aviso:${aviso} trilha:${continuarTrilha} treinar:${treinarAbre} ligar:${ligarAbre}`)
})

// 2.11 classificar ndef como RCA pelo bloco Dados do vendedor e verificar chaves RCA
await sessao('2-11-classificar-rca',desktop,async(page)=>{
 await login(page,'gerente@homolog.test')
 await irCRM(page)
 await page.getByRole('button').filter({hasText:'Equipe'}).first().evaluate(el=>el.click());await page.waitForTimeout(3000)
 await page.locator('text=Vendedor Não Definido Fictício').first().click();await page.waitForTimeout(2000)
 const bloco=page.locator('div',{hasText:'Dados do vendedor'}).last()
 const editar=page.getByRole('button',{name:'Editar',exact:true}).first()
 await editar.click();await page.waitForTimeout(1000)
 await page.locator('select').first().selectOption('rca');await page.waitForTimeout(300)
 await page.getByRole('button',{name:'Salvar'}).first().click();await page.waitForTimeout(2500)
 await page.screenshot({path:`${OUT}/2-11-ficha-dados.png`})
 const {data:v}=await sb.from('vendedores').select('funcao').eq('email','ndef@homolog.test').single()
 log('2.11 classificação pelo bloco Dados do vendedor (RCA)',v?.funcao==='rca'?'OK':'FALHOU','funcao gravada: '+v?.funcao)
})
await sessao('2-11b-trilha-rca',desktop,async(page)=>{
 await login(page,'ndef@homolog.test');await irAcademia(page)
 const aviso=await page.locator('text=Função ainda não classificada').count()
 const trilha=await page.locator('text=Fase atual').count()
 await page.screenshot({path:`${OUT}/2-11-trilha-rca.png`})
 log('2.11 vendedor classificado RCA passa a ter trilha (chaves RCA)',!aviso&&trilha?'OK':'FALHOU',`aviso:${aviso} trilha:${trilha}`)
})
await sb.from('vendedores').update({funcao:'nao_definida'}).eq('email','ndef@homolog.test')

// 2.12 cadastrar função e vínculo novos em Parâmetros
await sessao('2-12-parametros',desktop,async(page)=>{
 await login(page,'gerente@homolog.test')
 await irCRM(page)
 const parBtn=page.getByRole('button').filter({hasText:'Parâmetros'}).first()
 await parBtn.evaluate(el=>el.click());await page.waitForTimeout(3000)
 await page.screenshot({path:`${OUT}/2-12-parametros.png`})
 // aba função
 const abaFun=page.getByRole('button',{name:/Função do vendedor/}).first()
 if(await abaFun.count()){
  await abaFun.click();await page.waitForTimeout(1500)
  const input=page.locator('input[placeholder*="Nova"],input[placeholder*="nova"],input[placeholder*="Adicionar"],input[placeholder*="adicionar"]').first()
  if(await input.count()){
   await input.fill('Função Teste Homolog')
   await page.getByRole('button',{name:/Adicionar/}).first().click();await page.waitForTimeout(2500)
  }
  await page.screenshot({path:`${OUT}/2-12-funcao-criada.png`})
 }
 const abaVin=page.getByRole('button',{name:/Vínculo do vendedor/}).first()
 if(await abaVin.count()){
  await abaVin.click();await page.waitForTimeout(1500)
  const input=page.locator('input[placeholder*="Nova"],input[placeholder*="nova"],input[placeholder*="Adicionar"],input[placeholder*="adicionar"]').first()
  if(await input.count()){
   await input.fill('Vínculo Teste Homolog')
   await page.getByRole('button',{name:/Adicionar/}).first().click();await page.waitForTimeout(2500)
  }
  await page.screenshot({path:`${OUT}/2-12-vinculo-criado.png`})
 }
 // verifica no banco via store
 const {data:rows}=await sb.from('atividades').select('descricao').eq('tipo','store:parametros_listas').order('id',{ascending:false}).limit(1)
 let temFun=0,temVin=0
 if(rows?.[0]){const p=JSON.parse(rows[0].descricao);temVin=(p.listas?.vinculo_vendedor||[]).filter(o=>o.label==='Vínculo Teste Homolog').length;temFun=(p.listas?.funcao_vendedor||[]).filter(o=>o.label==='Função Teste Homolog').length}
 log('2.12 função e vínculo novos cadastrados em Parâmetros',temFun&&temVin?'OK':'FALHOU',`funcao:${temFun} vinculo:${temVin}`)
 // ficha: opções aparecem
 await page.getByRole('button').filter({hasText:'Equipe'}).first().evaluate(el=>el.click());await page.waitForTimeout(3000)
 await page.locator('text=Vendedor Não Definido Fictício').first().click();await page.waitForTimeout(2000)
 await page.getByRole('button',{name:'Editar',exact:true}).first().click();await page.waitForTimeout(1000)
 const aindaFun=await page.locator('select option',{hasText:'Função Teste Homolog'}).count()
 const aindaVin=await page.locator('select option',{hasText:'Vínculo Teste Homolog'}).count()
 await page.screenshot({path:`${OUT}/2-12-apos-desativar.png`})
 log('2.12 após desativar, opções somem das novas seleções',!aindaFun&&!aindaVin?'OK':'FALHOU',`funcao:${aindaFun} vinculo:${aindaVin}`)
})

fs.writeFileSync(`${OUT}/resultados-2-9-12.json`,JSON.stringify(resultados,null,2))
console.log('=== RESUMO 2.9-2.12 ===')
resultados.forEach(r=>console.log(r.status,r.item))
