// SOMENTE LEITURA: coleta evidências para recuperação dos itens zerados.
const fs=require('fs');
const {createClient}=require('../backend/node_modules/@supabase/supabase-js');
require('../backend/node_modules/dotenv').config({path:'backend/.env'});
const sb=createClient(process.env.SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY);
const pedidoIds=[1105,1106,1107,1108,1109,1110,1111,1113,1114,1115,1116,1118,1122,1124];
const excecoes=JSON.parse(fs.readFileSync('backups/p5-item7-12-excecoes-legivel.json','utf8')).excecoes||[];
async function all(table,select='*',order='id'){let out=[],from=0;for(;;){const {data,error}=await sb.from(table).select(select).order(order).range(from,from+999);if(error)throw new Error(table+': '+error.message);out.push(...(data||[]));if(!data||data.length<1000)break;from+=1000}return out}
async function inq(table,col,vals,select='*'){if(!vals.length)return[];const {data,error}=await sb.from(table).select(select).in(col,[...new Set(vals)]);if(error)throw new Error(table+': '+error.message);return data||[]}
(async()=>{
 const pedidos=await inq('pedidos','id',pedidoIds);
 const clienteIds=pedidos.map(p=>p.cliente_id);
 const relacionados=excecoes.flatMap(e=>[e.cardQueSairia?.id,e.cardQueFicaria?.id]).filter(Boolean);
 const allCids=[...new Set([...clienteIds,...relacionados])];
 const [clientes,vendedores,interacoes,tarefas,historico,propostas]=await Promise.all([
  inq('clientes','id',allCids), inq('vendedores','id',pedidos.map(p=>p.vendedor_id)),
  inq('interacoes','cliente_id',allCids), inq('tarefas','cliente_id',allCids), inq('historico_etapas','cliente_id',allCids), inq('propostas','cliente_id',allCids)
 ]);
 const {data:ativPeriodo,error:ae}=await sb.from('atividades').select('*').gte('created_at','2026-11-26T00:00:00-03:00').lte('created_at','2026-11-29T23:59:59-03:00').order('created_at');
 if(ae)throw new Error('atividades: '+ae.message);
 const produtos=await all('produtos');
 const numeros=pedidos.map(p=>p.numero);
 const nomes=clientes.flatMap(c=>[c.razao_social,c.nome_fantasia]).filter(Boolean).map(x=>String(x).toLowerCase());
 const atividadesRelevantes=(ativPeriodo||[]).filter(a=>{
   const s=String(a.descricao||'').toLowerCase();
   return numeros.some(n=>s.includes(String(n).toLowerCase())) || nomes.some(n=>n && s.includes(n));
 });
 const out={geradoEm:new Date().toISOString(),pedidoIds,allCids,pedidos,clientes,vendedores,interacoes,tarefas,historico,propostas,atividadesRelevantes,produtos};
 fs.writeFileSync('backups/item0-evidencias-brutas.json',JSON.stringify(out,null,2));
 console.log('gravado backups/item0-evidencias-brutas.json');
 console.log({pedidos:pedidos.length,clientes:clientes.length,interacoes:interacoes.length,tarefas:tarefas.length,historico:historico.length,propostas:propostas.length,atividadesRelevantes:atividadesRelevantes.length,produtos:produtos.length});
})().catch(e=>{console.error(e);process.exit(1)});
