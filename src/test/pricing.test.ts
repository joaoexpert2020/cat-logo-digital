import { describe, expect, it } from 'vitest'
import { descontoUnitario, resolverDescontos } from '@/lib/pricing'

describe('regras comerciais', () => {
  it('limita desconto fixo ao preço original do produto', () => {
    expect(descontoUnitario(1000, { tipo: 'fixo', valorCentavos: 1500, percentual: 0 })).toBe(1000)
  })

  it('arredonda desconto percentual em centavos', () => {
    expect(descontoUnitario(1099, { tipo: 'percentual', valorCentavos: 0, percentual: 10 })).toBe(110)
  })

  it('não acumula promoções e cupom por padrão e escolhe o maior desconto', () => {
    expect(resolverDescontos({ subtotal: 10000, descontoPromocoes: 1500, descontoCupom: 2000, acumular: false })).toEqual({
      descontoPromocoesAplicado: 0,
      descontoCupomAplicado: 2000,
      descontoTotal: 2000,
      totalMercadorias: 8000,
    })
  })

  it('mantém promoções quando seu desconto é maior que o cupom', () => {
    expect(resolverDescontos({ subtotal: 10000, descontoPromocoes: 2500, descontoCupom: 2000, acumular: false })).toEqual({
      descontoPromocoesAplicado: 2500,
      descontoCupomAplicado: 0,
      descontoTotal: 2500,
      totalMercadorias: 7500,
    })
  })

  it('só acumula quando isso foi permitido e nunca gera total negativo', () => {
    expect(resolverDescontos({ subtotal: 3000, descontoPromocoes: 2500, descontoCupom: 2000, acumular: true })).toEqual({
      descontoPromocoesAplicado: 2500,
      descontoCupomAplicado: 500,
      descontoTotal: 3000,
      totalMercadorias: 0,
    })
  })
})
