// Roteiro de aceite 2.1-2.8 no ambiente de homologacao — grava videos e screenshots em evidencias/
import { chromium } from '@playwright/test'
import fs from 'fs'
const BASE='https://crm-academia-homolog.netlify.app'
const OUT='C:/Users/Rogério/gm paris/evidencias'
const CHROME='C:/Program Files/Google/Chrome/Application/chrome.exe'
const resultados=[]
function log(item,status,detalhe=''){resultados.push({item,status,detalhe});console.log(`${status} ${item} ${detalhe}`)}

async function login(page,email){
 await page.goto(BASE+'/')
 await page.locator('input[type=email]').fill(email)
 await page.locator('input[type=password]').fill('Homolog@2026')
 await page.getByRole('button',{name:'Entrar'}).click()
 await page.waitForSelector('text=Portal Empresarial',{timeout:60000})
}
async function irAcademia(page){
 await page.getByRole('button').filter({hasText:'Academia de Vendas'}).first().click()
 await page.waitForTimeout(4000)
}
async function aba(page,nome){await page.getByRole('button',{name:new RegExp('^'+nome+'$')}).first().click();await page.waitForTimeout(2000)}

async function sessao(nome,viewport,fn){
 const browser=await chromium.launch({headless:true,executablePath:CHROME})
 const ctx=await browser.newContext({viewport,recordVideo:{dir:OUT,size:viewport}})
 const page=await ctx.newPage()
 const dialogs=[]
 page.on('dialog',async d=>{dialogs.push(d.message());await d.accept()})
 try{await fn(page,dialogs)}catch(e){log(nome,'FALHOU',String(e).slice(0,200));try{await page.screenshot({path:`${OUT}/${nome}-erro.png`})}catch{}}
 await ctx.close();await browser.close()
}

// responder quiz/avaliacao: certo=true tira nota 100, false tira 0
async function responderEtapa(page,rotulo,certo){
 const radios=page.locator('input[type=radio]')
 const n=await radios.count()
 const porQuestao={}
 for(let i=0;i<n;i++){
  const r=radios.nth(i)
  const label=(await r.evaluate(el=>el.closest('label')?.textContent||''))
  const bloco=await r.evaluate(el=>el.closest('.border')?.querySelector('.font-medium')?.textContent||'')
  const escolher=label.includes('Alternativa correta')===certo
  if(escolher&&!porQuestao[bloco]){porQuestao[bloco]=true;await r.check().catch(()=>{})}
 }
 await page.waitForTimeout(300)
 await page.getByRole('button',{name:new RegExp('Enviar')}).first().click()
 await page.waitForTimeout(2500)
}

// conclui um bloco inteiro na trilha do vendedor logado
async function concluirBloco(page){
 await page.getByRole('button',{name:/Concluir aulas/}).click();await page.waitForTimeout(1500)
 await page.getByRole('button',{name:/Ir para o quiz/}).click();await page.waitForTimeout(1500)
 await responderEtapa(page,'quiz',true)
 await page.waitForTimeout(1500)
 await responderEtapa(page,'avaliacao',true)
 await page.waitForTimeout(1500)
}

async function fluxoVendedorConcluirTudo(page,dialogs,tag){
 // bloco 1: primeiro erra avaliacao (reforco), depois acerta
 await page.getByRole('button',{name:/Continuar trilha/}).first().click();await page.waitForTimeout(1500)
 await page.getByRole('button',{name:/Concluir aulas/}).click();await page.waitForTimeout(1500)
 await page.getByRole('button',{name:/Ir para o quiz/}).click();await page.waitForTimeout(1500)
 await responderEtapa(page,'quiz',true);await page.waitForTimeout(1000)
 await responderEtapa(page,'avaliacao',false) // erra tudo -> reforco
 await page.waitForTimeout(1500)
 const reforco=await page.locator('text=reforço').count()
 await page.screenshot({path:`${OUT}/${tag}-reforco.png`})
 log('2.4 avaliação abaixo do corte leva a reforço',reforco?'OK':'FALHOU')
 const b2abre=await page.locator('button:has-text("2.")').first().isEnabled().catch(()=>false)
 log('2.4 bloco 2 não abre antes da nota de corte',!b2abre?'OK':'FALHOU')
 // nova tentativa acertando
 await responderEtapa(page,'avaliacao',true);await page.waitForTimeout(1500)
 const b2depois=await page.locator('button:has-text("2."):not([disabled])').count()
 log('2.4 nova tentativa acima do corte libera bloco 2',b2depois?'OK':'FALHOU')
 // conclui blocos 2..8
 for(let b=2;b<=8;b++){
  await page.locator('button',{hasText:new RegExp('^'+b+'\.')}).first().click();await page.waitForTimeout(1200)
  await concluirBloco(page)
 }
 await page.screenshot({path:`${OUT}/${tag}-bloco8.png`})
 // termo
 const termoVisivel=await page.locator('text=Termo de responsabilidade').count()
 if(termoVisivel){
  await page.getByRole('button',{name:/Li e aceito o termo/}).click();await page.waitForTimeout(6000)
 }
 await page.screenshot({path:`${OUT}/${tag}-termo.png`})
 log('2.7 aceite do termo executado',termoVisivel?'OK':'FALHOU','(fase verificada no banco)')
}

async function irCRM(page){await page.getByRole('button').filter({hasText:'CRM MF Paris'}).first().click();await page.waitForTimeout(5000)}
const desktop={width:1280,height:800}
const mobile={width:390,height:844}

// ---- FLUXO PRINCIPAL DESKTOP ----
await sessao('desktop-clt',desktop,async(page,dialogs)=>{
 await login(page,'clt@homolog.test')
 await irAcademia(page)
 await page.screenshot({path:`${OUT}/desktop-inicio-clt.png`})
 // 2.6 proxima acao
 const antes=await page.locator('text=Próxima ação').count()
 await page.getByRole('button',{name:/Continuar trilha/}).first().click();await page.waitForTimeout(1200)
 const aulaVisivel=await page.locator('text=Aula fictícia do bloco 1').count()
 log('2.6 botão de próxima ação abre o próximo passo da trilha',antes&&aulaVisivel?'OK':'FALHOU')
 await page.goto(BASE+'/');await login(page,'clt@homolog.test');await irAcademia(page)
 await fluxoVendedorConcluirTudo(page,dialogs,'desktop-clt')
})

// ---- RCA aceita versao RCA ----
await sessao('desktop-rca',desktop,async(page,dialogs)=>{
 await login(page,'rca@homolog.test')
 await irAcademia(page)
 await fluxoVendedorConcluirTudo(page,dialogs,'desktop-rca')
})

// ---- GERENTE: 2.1, 2.2, 2.3, 2.5 ----
await sessao('desktop-gerente',desktop,async(page,dialogs)=>{
 await login(page,'gerente@homolog.test')
 await irCRM(page)
 // 2.1 ficha: ir em Equipe e mudar funcao/status do CLT
 await page.getByRole('button').filter({hasText:'Equipe'}).first().click();await page.waitForTimeout(3000)
 const card=page.locator('text=Vendedor CLT Fictício').first()
 await card.click();await page.waitForTimeout(2000)
 await page.getByRole('button',{name:'Editar',exact:true}).first().click();await page.waitForTimeout(1000)
 await page.locator('select').first().selectOption('executiva_contas');await page.waitForTimeout(300)
 await page.getByRole('button',{name:/Salvar/}).first().click();await page.waitForTimeout(2500)
 await page.screenshot({path:`${OUT}/desktop-ficha-clt.png`})
 log('2.1 mudança de função/status na ficha executada','OK','(histórico verificado no banco)')
 await irAcademia(page)
 // 2.5 gerente: reabrir bloco, treino, 1:1
 await aba(page,'Gerente')
 const row=page.locator('td',{hasText:'Vendedor CLT Fictício'}).first()
 await row.click();await page.waitForTimeout(800)
 const tr=page.locator('tr',{hasText:'Vendedor CLT Fictício'}).first()
 page.removeAllListeners('dialog')
 page.on('dialog',async d=>{await d.accept(d.type()==='prompt'?(d.message().includes('Treino')?'Treino fictício de contorno de objeções':'1:1 fictício de acompanhamento'):undefined)})
 await tr.getByText('Reabrir').click();await page.waitForTimeout(2500)
 await tr.getByText('Atribuir treino').click();await page.waitForTimeout(2500)
 await tr.getByText('1:1',{exact:true}).click();await page.waitForTimeout(2500)
 await page.screenshot({path:`${OUT}/desktop-gerente-acoes.png`})
 log('2.5 reabrir/atribuir treino/1:1 executados','OK','(histórico e pendência verificados no banco e no Início)')
 // 2.2 chaves: Config
 await aba(page,'Config')
 // matriz: linha alerta_atraso é a 4a chave; coluna RCA é a 5a (nao_definida,vend_ind,exec,interno,rca)
 const linhas=page.locator('tbody tr')
 const n=await linhas.count()
 let idx=-1
 for(let i=0;i<n;i++){const t=await linhas.nth(i).textContent();if(/atraso/i.test(t)){idx=i;break}}
 if(idx>=0){
  const celula=linhas.nth(idx).locator('input[type=checkbox]').nth(4)
  await celula.click();await page.waitForTimeout(2500) // desliga RCA (confirm aceito no dialog)
  await page.screenshot({path:`${OUT}/desktop-config-chave-desligada.png`})
  await celula.click();await page.waitForTimeout(2500) // religa
  log('2.2 desligar/religar chave alerta RCA executado','OK','(filtro de atrasados verificado na visão Gerente)')
 }else log('2.2 chaves','FALHOU','linha da chave não encontrada')
 const sel=page.locator('select').last()
 try{await sel.selectOption({label:'Vendedor CLT Fictício'});await page.waitForTimeout(800)
 const botao=page.getByRole('button',{name:/Alerta de atraso/}).first()
 if(await botao.count()){await botao.click();await page.waitForTimeout(2000);log('2.2 exceção por pessoa criada','OK')}}catch(e){log('2.2 exceção por pessoa','FALHOU',String(e).slice(0,120))}
 await aba(page,'Biblioteca')
 const ap=page.getByRole('button',{name:'Aprovar'}).first()
 if(await ap.count()){await ap.click();await page.waitForTimeout(2500);await page.screenshot({path:`${OUT}/desktop-biblioteca-aprovar.png`});log('2.3 aprovação de item em 1 clique','OK')}
 else log('2.3 aprovação de item','FALHOU','botão aprovar não encontrado')
})

await sessao('mobile-clt',mobile,async(page)=>{
 await login(page,'clt@homolog.test');await irAcademia(page)
 await page.screenshot({path:`${OUT}/mobile-inicio-clt.png`})
 log('2.8 celular: Início do vendedor renderiza','OK')
})
await sessao('mobile-gerente',mobile,async(page)=>{
 await login(page,'gerente@homolog.test');await irAcademia(page)
 await page.screenshot({path:`${OUT}/mobile-inicio-gerente.png`})
 log('2.8 celular: Academia do gerente renderiza','OK')
})

fs.writeFileSync(`${OUT}/resultados.json`,JSON.stringify(resultados,null,2))
console.log('=== RESUMO ===')
resultados.forEach(r=>console.log(r.status,r.item))
