export type Desconto = {
  tipo: 'fixo' | 'percentual'
  valorCentavos: number
  percentual: number
}

export function descontoUnitario(precoCentavos: number, desconto: Desconto): number {
  const bruto = desconto.tipo === 'fixo'
    ? Math.trunc(desconto.valorCentavos)
    : Math.round(precoCentavos * desconto.percentual / 100)
  return Math.max(0, Math.min(precoCentavos, bruto))
}

export function resolverDescontos(params: {
  subtotal: number
  descontoPromocoes: number
  descontoCupom: number
  acumular: boolean
}) {
  const { subtotal, descontoPromocoes, descontoCupom, acumular } = params
  const limite = Math.max(0, subtotal)
  const promocoes = Math.max(0, Math.min(limite, descontoPromocoes))
  const cupom = Math.max(0, Math.min(limite, descontoCupom))
  const descontoTotal = acumular
    ? Math.min(limite, promocoes + cupom)
    : Math.max(promocoes, cupom)
  return {
    descontoPromocoesAplicado: acumular || promocoes >= cupom ? promocoes : 0,
    descontoCupomAplicado: acumular || cupom > promocoes ? Math.min(cupom, limite - (acumular ? promocoes : 0)) : 0,
    descontoTotal,
    totalMercadorias: limite - descontoTotal,
  }
}
