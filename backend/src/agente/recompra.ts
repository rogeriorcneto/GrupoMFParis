// ============================================================
// recompra.ts — cálculo compartilhado de recorrência de compra.
// Usado pelo endpoint /recompras e pelo worker do Motor de IA.
// ============================================================

export interface RecompraCliente {
  cliente_id: number
  razao_social: string
  nome_fantasia: string
  cnpj: string
  cidade: string
  uf: string
  vendedor: string
  vendedor_id: number | null
  contato_nome: string
  whatsapp: string
  contato_telefone: string
  num_compras: number
  ciclo_medio_dias: number | null
  confianca: 'alta' | 'media' | 'insuficiente'
  ultima_compra: string
  proxima_prevista: string | null
  dias_para_proxima: number | null
  produtos_homologados: any[] | null
}

/** Calcula ciclo por cliente usando vendas confirmadas (pedidos tipo=venda).
 *  Ciclo = mediana dos intervalos em dias; próxima = última compra + ciclo. */
export async function calcularRecompras(clienteIds?: number[]): Promise<RecompraCliente[]> {
  const { supabase } = await import('../supabase.js')

  let qVendas: any = supabase
    .from('pedidos')
    .select('cliente_id, data_criacao')
    .eq('tipo', 'venda')
    .eq('status', 'confirmado')
    .order('data_criacao', { ascending: true })
  if (clienteIds?.length) qVendas = qVendas.in('cliente_id', clienteIds)
  const { data: vendas, error: errV } = await qVendas
  if (errV) throw errV

  const porCliente = new Map<number, string[]>()
  for (const v of vendas || []) {
    const id = Number(v.cliente_id)
    if (!porCliente.has(id)) porCliente.set(id, [])
    porCliente.get(id)!.push(v.data_criacao)
  }

  const ids = Array.from(porCliente.keys())
  if (ids.length === 0) return []

  const { data: clientes, error: errC } = await supabase
    .from('clientes')
    .select('id, razao_social, nome_fantasia, cnpj, vendedor_id, endereco_cidade, endereco_estado, whatsapp, contato_telefone, contato_nome, produtos_homologados')
    .in('id', ids)
  if (errC) throw errC
  const cliMap = new Map((clientes || []).map((c: any) => [Number(c.id), c]))

  const vendIds = Array.from(new Set((clientes || []).map((c: any) => Number(c.vendedor_id)).filter(Boolean)))
  const { data: vendedores } = await supabase.from('vendedores').select('id, nome').in('id', vendIds.length ? vendIds : [0])
  const vendMap = new Map((vendedores || []).map((v: any) => [Number(v.id), v.nome]))

  const hoje = new Date()
  return ids.map(id => {
    const datas = porCliente.get(id)!.map(d => new Date(d)).sort((a, b) => a.getTime() - b.getTime())
    const numCompras = datas.length
    const ultima = datas[datas.length - 1]
    let cicloMedio: number | null = null
    let confianca: RecompraCliente['confianca'] = 'insuficiente'
    if (numCompras >= 2) {
      const intervalos: number[] = []
      for (let i = 1; i < datas.length; i++) {
        intervalos.push((datas[i].getTime() - datas[i - 1].getTime()) / 86400000)
      }
      intervalos.sort((a, b) => a - b)
      cicloMedio = Math.round(intervalos[Math.floor(intervalos.length / 2)])
      if (numCompras >= 4) {
        const media = intervalos.reduce((a, b) => a + b, 0) / intervalos.length
        const desvio = Math.sqrt(intervalos.reduce((a, b) => a + (b - media) ** 2, 0) / intervalos.length)
        confianca = desvio / media < 0.35 ? 'alta' : 'media'
      } else {
        confianca = 'media'
      }
    }
    const proxima = cicloMedio ? new Date(ultima.getTime() + cicloMedio * 86400000) : null
    const diasParaProxima = proxima ? Math.ceil((proxima.getTime() - hoje.getTime()) / 86400000) : null
    const cli: any = cliMap.get(id) || {}
    return {
      cliente_id: id,
      razao_social: cli.razao_social || '',
      nome_fantasia: cli.nome_fantasia || '',
      cnpj: cli.cnpj || '',
      cidade: cli.endereco_cidade || '',
      uf: cli.endereco_estado || '',
      vendedor: vendMap.get(Number(cli.vendedor_id)) || 'Banco de Clientes',
      vendedor_id: cli.vendedor_id ? Number(cli.vendedor_id) : null,
      contato_nome: cli.contato_nome || '',
      whatsapp: cli.whatsapp || cli.contato_telefone || '',
      contato_telefone: cli.contato_telefone || '',
      num_compras: numCompras,
      ciclo_medio_dias: cicloMedio,
      confianca,
      ultima_compra: ultima.toISOString().slice(0, 10),
      proxima_prevista: proxima ? proxima.toISOString().slice(0, 10) : null,
      dias_para_proxima: diasParaProxima,
      produtos_homologados: Array.isArray(cli.produtos_homologados) ? cli.produtos_homologados : null,
    }
  }).sort((a, b) => (a.dias_para_proxima ?? 9999) - (b.dias_para_proxima ?? 9999))
}
