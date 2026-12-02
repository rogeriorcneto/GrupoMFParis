# Tabela Oficial de Mapeamento de Etapas Omie (DMS — kanban Pedido de Venda)

| Codigo | Nome real na DMS (etapa do pedido) | Nome padrao Omie | Inativo | Aba Pedidos exibe hoje | Card Funil exibe hoje | Diverge? |
|---|---|---|---|---|---|---|
| 00 | Proposta | Proposta | S | (sem mapeamento) | (sem mapeamento) | SIM |
| 10 | Pedidos | Pedido de Venda | N | Análise Financeira | Análise Financeira | SIM |
| 15 | (coluna não existe no kanban de pedidos) | - | - | (sem mapeamento) | (sem mapeamento) | SIM |
| 20 | Faturar | Separar Estoque | N | Separado no Estoque | Faturar | SIM |
| 30 | (coluna não existe no kanban de pedidos) | - | - | Separado no Estoque | Separado no Estoque | SIM |
| 40 | (coluna não existe no kanban de pedidos) | - | - | Faturar | Faturado | SIM |
| 50 | Separado no Estoque | Faturar | N | Faturado | Coletado | SIM |
| 60 | Faturado | Faturado | N | Faturado | Entregue | SIM |
| 70 | Coletado | Entrega | N | Coletado | Entregue | SIM |
| 80 | Entregue | <disponível> | N | Entregue | Entregue | nao |

## Todos os cadastros de etapas retornados pela API (bruto)

```json
[
  {
    "tipoDocumento": "",
    "keys": {},
    "etapas": []
  },
  {
    "tipoDocumento": "cCodOperacao=01,cDescOperacao=Venda de Serviço",
    "keys": {
      "cCodOperacao": "01",
      "cDescOperacao": "Venda de Serviço"
    },
    "etapas": [
      {
        "cCodigo": "00",
        "cDescrPadrao": "Proposta",
        "cDescricao": "",
        "cInativo": "S"
      },
      {
        "cCodigo": "10",
        "cDescrPadrao": "Ordem de Serviço",
        "cDescricao": "Ordem de Serviço",
        "cInativo": "N"
      },
      {
        "cCodigo": "20",
        "cDescrPadrao": "Em Execução",
        "cDescricao": "Em Execução",
        "cInativo": "N"
      },
      {
        "cCodigo": "30",
        "cDescrPadrao": "Executada",
        "cDescricao": "Executada",
        "cInativo": "N"
      },
      {
        "cCodigo": "40",
        "cDescrPadrao": "<disponível>",
        "cDescricao": "<disponível>",
        "cInativo": "S"
      },
      {
        "cCodigo": "50",
        "cDescrPadrao": "Faturar",
        "cDescricao": "Faturar",
        "cInativo": "N"
      },
      {
        "cCodigo": "60",
        "cDescrPadrao": "Faturado",
        "cDescricao": "Faturado",
        "cInativo": "N"
      }
    ]
  },
  {
    "tipoDocumento": "cCodOperacao=11,cDescOperacao=Venda de Produto",
    "keys": {
      "cCodOperacao": "11",
      "cDescOperacao": "Venda de Produto"
    },
    "etapas": [
      {
        "cCodigo": "00",
        "cDescrPadrao": "Proposta",
        "cDescricao": "Proposta",
        "cInativo": "S"
      },
      {
        "cCodigo": "10",
        "cDescrPadrao": "Pedido de Venda",
        "cDescricao": "Pedidos",
        "cInativo": "N"
      },
      {
        "cCodigo": "20",
        "cDescrPadrao": "Separar Estoque",
        "cDescricao": "Faturar",
        "cInativo": "N"
      },
      {
        "cCodigo": "50",
        "cDescrPadrao": "Faturar",
        "cDescricao": "Separado no Estoque",
        "cInativo": "N"
      },
      {
        "cCodigo": "60",
        "cDescrPadrao": "Faturado",
        "cDescricao": "Faturado",
        "cInativo": "N"
      },
      {
        "cCodigo": "70",
        "cDescrPadrao": "Entrega",
        "cDescricao": "Coletado",
        "cInativo": "N"
      },
      {
        "cCodigo": "80",
        "cDescrPadrao": "<disponível>",
        "cDescricao": "Entregue",
        "cInativo": "N"
      }
    ]
  },
  {
    "tipoDocumento": "cCodOperacao=13,cDescOperacao=Devolução de Venda",
    "keys": {
      "cCodOperacao": "13",
      "cDescOperacao": "Devolução de Venda"
    },
    "etapas": [
      {
        "cCodigo": "10",
        "cDescrPadrao": "Devolução de Venda",
        "cDescricao": "Devolução de Venda",
        "cInativo": "N"
      }
    ]
  },
  {
    "tipoDocumento": "cCodOperacao=14,cDescOperacao=Remessa de Produto",
    "keys": {
      "cCodOperacao": "14",
      "cDescOperacao": "Remessa de Produto"
    },
    "etapas": [
      {
        "cCodigo": "10",
        "cDescrPadrao": "Remessa de Produto",
        "cDescricao": "Remessa de Produto",
        "cInativo": "N"
      }
    ]
  },
  {
    "tipoDocumento": "cCodOperacao=16,cDescOperacao=Nota Complementar de Saída",
    "keys": {
      "cCodOperacao": "16",
      "cDescOperacao": "Nota Complementar de Saída"
    },
    "etapas": [
      {
        "cCodigo": "10",
        "cDescrPadrao": "Nota Complementar ou de Ajuste",
        "cDescricao": "Nota Complementar ou de Ajuste",
        "cInativo": "N"
      }
    ]
  },
  {
    "tipoDocumento": "cCodOperacao=21,cDescOperacao=Compra de Produto",
    "keys": {
      "cCodOperacao": "21",
      "cDescOperacao": "Compra de Produto"
    },
    "etapas": [
      {
        "cCodigo": "10",
        "cDescrPadrao": "Pedido de Compra",
        "cDescricao": "Pedido de Compra",
        "cInativo": "N"
      },
      {
        "cCodigo": "15",
        "cDescrPadrao": "Aprovação",
        "cDescricao": "Aprovação",
        "cInativo": "N"
      },
      {
        "cCodigo": "20",
        "cDescrPadrao": "Requisição",
        "cDescricao": "Requisição",
        "cInativo": "N"
      },
      {
        "cCodigo": "30",
        "cDescrPadrao": "Marketplace",
        "cDescricao": "Marketplace",
        "cInativo": "S"
      },
      {
        "cCodigo": "40",
        "cDescrPadrao": "Faturado pelo Fornecedor",
        "cDescricao": "Faturado pelo Fornecedor",
        "cInativo": "N"
      },
      {
        "cCodigo": "60",
        "cDescrPadrao": "Recebido",
        "cDescricao": "Recebido",
        "cInativo": "N"
      },
      {
        "cCodigo": "80",
        "cDescrPadrao": "Conferido",
        "cDescricao": "Conferido",
        "cInativo": "N"
      }
    ]
  },
  {
    "tipoDocumento": "cCodOperacao=22,cDescOperacao=Compra de Produto (Importação)",
    "keys": {
      "cCodOperacao": "22",
      "cDescOperacao": "Compra de Produto (Importação)"
    },
    "etapas": [
      {
        "cCodigo": "10",
        "cDescrPadrao": "Importação de Mercadoria",
        "cDescricao": "Importação de Mercadoria",
        "cInativo": "N"
      }
    ]
  },
  {
    "tipoDocumento": "cCodOperacao=23,cDescOperacao=Devolução ao Fornecedor",
    "keys": {
      "cCodOperacao": "23",
      "cDescOperacao": "Devolução ao Fornecedor"
    },
    "etapas": [
      {
        "cCodigo": "10",
        "cDescrPadrao": "Devolução ao Fornecedor",
        "cDescricao": "Devolução ao Fornecedor",
        "cInativo": "N"
      }
    ]
  },
  {
    "tipoDocumento": "cCodOperacao=24,cDescOperacao=Retorno de Remessa",
    "keys": {
      "cCodOperacao": "24",
      "cDescOperacao": "Retorno de Remessa"
    },
    "etapas": [
      {
        "cCodigo": "10",
        "cDescrPadrao": "Nota de Entrada",
        "cDescricao": "Nota de Entrada",
        "cInativo": "N"
      }
    ]
  },
  {
    "tipoDocumento": "cCodOperacao=26,cDescOperacao=Nota Complementar de Entrada",
    "keys": {
      "cCodOperacao": "26",
      "cDescOperacao": "Nota Complementar de Entrada"
    },
    "etapas": [
      {
        "cCodigo": "10",
        "cDescrPadrao": "Complementar ou Ajuste",
        "cDescricao": "Complementar ou Ajuste",
        "cInativo": "N"
      }
    ]
  },
  {
    "tipoDocumento": "cCodOperacao=28,cDescOperacao=Ordem de Produção",
    "keys": {
      "cCodOperacao": "28",
      "cDescOperacao": "Ordem de Produção"
    },
    "etapas": [
      {
        "cCodigo": "10",
        "cDescrPadrao": "A Produzir",
        "cDescricao": "A Produzir",
        "cInativo": "N"
      },
      {
        "cCodigo": "20",
        "cDescrPadrao": "Produzindo",
        "cDescricao": "Produzindo",
        "cInativo": "N"
      },
      {
        "cCodigo": "30",
        "cDescrPadrao": "Qualidade",
        "cDescricao": "Qualidade",
        "cInativo": "N"
      },
      {
        "cCodigo": "40",
        "cDescrPadrao": "Conferido",
        "cDescricao": "Conferido",
        "cInativo": "N"
      },
      {
        "cCodigo": "60",
        "cDescrPadrao": "Concluído",
        "cDescricao": "Concluído",
        "cInativo": "N"
      },
      {
        "cCodigo": "80",
        "cDescrPadrao": "Armazenado",
        "cDescricao": "Armazenado",
        "cInativo": "N"
      }
    ]
  }
]
```