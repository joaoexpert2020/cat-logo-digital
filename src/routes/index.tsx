import { createFileRoute } from '@tanstack/react-router'
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { CreditCard, Menu, Minus, Package, Plus, Search, ShieldCheck, ShoppingCart, Truck } from 'lucide-react'
import { calcularCheckout, empresas, finalizarPedido, opcoesEntrega, precosCatalogo, produtos, request, type Checkout, type Empresa, type OpcoesEntrega, type PrecoCatalogo, type Produto } from '../lib/catalog-api'

export const Route = createFileRoute('/')({
  component: Catalogo,
  head: () => ({ meta: [
    { title: 'Catálogo Digital | Bebidas com entrega' },
    { name: 'description', content: 'Escolha bebidas, aplique cupons e faça seu pedido para entrega ou retirada.' },
    { property: 'og:title', content: 'Catálogo Digital | Bebidas com entrega' },
    { property: 'og:description', content: 'Catálogo da distribuidora com ofertas, cupons e pedidos para entrega ou retirada.' },
    { property: 'og:type', content: 'website' },
    { name: 'twitter:card', content: 'summary_large_image' },
  ] }),
})
const money = (n: number) => (n / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const defaultDelivery: OpcoesEntrega = { modalidade: 'fixa', taxa_fixa_centavos: 0, retirada_ativa: true, frete_gratis_ativo: false, frete_gratis_minimo_centavos: null, bairros: [] }

function Catalogo() {
  const [empresa, setEmpresa] = useState<Empresa | null>(null)
  const [items, setItems] = useState<Produto[]>([])
  const [q, setQ] = useState('')
  const [cat, setCat] = useState('Todos')
  const [cart, setCart] = useState<Record<string, number>>({})
  const [phone, setPhone] = useState('')
  const [name, setName] = useState('')
  const [address, setAddress] = useState('')
  const [payment, setPayment] = useState('pix')
  const [coupon, setCoupon] = useState('')
  const [modality, setModality] = useState<'entrega' | 'retirada'>('entrega')
  const [district, setDistrict] = useState('')
  const [delivery, setDelivery] = useState<OpcoesEntrega>(defaultDelivery)
  const [prices, setPrices] = useState<Record<string, PrecoCatalogo>>({})
  const [quote, setQuote] = useState<Checkout | null>(null)
  const [quoteLoading, setQuoteLoading] = useState(false)
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)
  const [categories, setCategories] = useState<{ nome: string; imagem_url: string | null }[]>([])
  const [menuOpen, setMenuOpen] = useState(false)
  const key = useRef('')
  const lock = useRef(false)

  useEffect(() => {
    let active = true
    empresas().then(async list => {
      const slug = new URLSearchParams(window.location.search).get('loja')
      const selectedCompany = slug ? list.find(x => x.slug === slug) : list[0]
      if (!active || !selectedCompany) { setLoading(false); return }
      setEmpresa(selectedCompany)
      const filter = 'empresa_id=eq.' + encodeURIComponent(selectedCompany.id)
      const [productRows, categoryRows] = await Promise.all([
        produtos(selectedCompany.id),
        request<{ nome: string; imagem_url: string | null }[]>('/rest/v1/categorias_catalogo?' + filter + '&ativo=eq.true&order=ordem'),
      ])
      if (!active) return
      setItems(productRows); setCategories(categoryRows)
      const [priceRows, deliveryOptions] = await Promise.all([
        precosCatalogo(selectedCompany.id).catch(() => []),
        opcoesEntrega(selectedCompany.id).catch(() => defaultDelivery),
      ])
      if (!active) return
      setPrices(Object.fromEntries(priceRows.map(row => [row.produto_id, row])))
      setDelivery(deliveryOptions)
      if (deliveryOptions.bairros.length === 1) setDistrict(deliveryOptions.bairros[0]?.bairro ?? '')
    }).catch(() => { if (active) setMsg('Não foi possível carregar o catálogo.') }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  const selected = useMemo(() => items.filter(p => (cart[p.id] ?? 0) > 0), [items, cart])
  const checkoutItems = useMemo(() => selected.map(p => ({ produto_id: p.id, quantidade: cart[p.id] ?? 0 })), [selected, cart])
  const count = selected.reduce((sum, p) => sum + (cart[p.id] ?? 0), 0)
  const localSubtotal = selected.reduce((sum, p) => sum + p.preco_centavos * (cart[p.id] ?? 0), 0)
  const localPromotions = selected.reduce((sum, p) => sum + Math.max(0, p.preco_centavos - (prices[p.id]?.preco_promocional_centavos ?? p.preco_centavos)) * (cart[p.id] ?? 0), 0)
  const localTotal = localSubtotal - localPromotions
  const cartSignature = JSON.stringify(checkoutItems)

  useEffect(() => {
    if (!empresa || !checkoutItems.length) { setQuote(null); setQuoteLoading(false); return }
    let active = true
    const timer = window.setTimeout(() => {
      setQuoteLoading(true)
      calcularCheckout(empresa.id, checkoutItems, coupon, modality, district).then(result => {
        if (active) { setQuote(result); setMsg('') }
      }).catch(error => {
        if (active) { setQuote(null); setMsg(error instanceof Error ? error.message : 'Não foi possível calcular o pedido.') }
      }).finally(() => { if (active) setQuoteLoading(false) })
    }, 250)
    return () => { active = false; window.clearTimeout(timer) }
  // cartSignature representa os itens sem recriar o efeito a cada renderização.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [empresa, cartSignature, coupon, modality, district])

  const change = (product: Produto, delta: number) => {
    key.current = ''
    setMsg('')
    setCart(current => ({ ...current, [product.id]: Math.max(0, Math.min(1000, Math.floor(product.estoque ?? 0), (current[product.id] ?? 0) + delta)) }))
  }

  async function send() {
    if (!empresa || !count || lock.current) return
    lock.current = true; setBusy(true); setMsg('')
    try {
      key.current ||= crypto.randomUUID()
      const result = await finalizarPedido(empresa.id, key.current, phone, name, address, payment, checkoutItems, coupon, modality, district)
      setCart({}); setQuote(null); setCoupon(''); key.current = ''
      setMsg('Pedido recebido! Protocolo: ' + result.id + ' · Total: ' + money(result.total_centavos))
    } catch (error) {
      setMsg(error instanceof Error ? error.message : 'Não foi possível enviar o pedido.')
    } finally { lock.current = false; setBusy(false) }
  }

  const accent = ({ verde: '#065f46', azul: '#1d4ed8', vermelho: '#b91c1c', escuro: '#18181b', laranja: '#c2410c', amarelo: '#facc15' } as Record<string, string>)[empresa?.tema || 'verde'] || '#065f46'
  const categoryIcon = (value: string) => /cerve/i.test(value) ? '🍺' : /destil/i.test(value) ? '🥃' : /refri/i.test(value) ? '🥤' : /energ/i.test(value) ? '⚡' : /água|agua/i.test(value) ? '💧' : /suco/i.test(value) ? '🧃' : /gelo/i.test(value) ? '🧊' : '📦'
  const visibleProducts = items.filter(product => (cat === 'Todos' || (product.categoria_comercial || product.categoria || 'Outros').toLowerCase() === cat.toLowerCase()) && (product.descricao_comercial || product.descricao).toLowerCase().includes(q.toLowerCase()))

  return <main style={{ '--brand': accent, '--brand-fg': empresa?.tema === 'amarelo' ? '#18181b' : '#ffffff' } as CSSProperties} className="min-h-screen bg-[#0c0c0d] text-zinc-100">
    <div className="mx-auto w-full px-4 pb-28 md:px-8 xl:px-10 2xl:px-12">
      <header className="relative flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 py-3 md:flex-nowrap">
        <button type="button" aria-label="Menu" aria-expanded={menuOpen} className="p-2 md:hidden" onClick={() => setMenuOpen(v => !v)}><Menu size={23} /></button>
        <a href="#" className="flex min-w-0 flex-1 items-center justify-center gap-2 md:flex-none md:justify-start md:gap-3">{empresa?.logo_url ? <img src={empresa.logo_url} alt="Logo da distribuidora" className="h-12 w-12 shrink-0 object-contain md:h-16 md:w-20" /> : <Package className="h-9 w-9 shrink-0 text-[var(--brand)] md:h-11 md:w-11" />}<div className="min-w-0"><strong className="block truncate text-xl font-bold leading-tight tracking-tight md:text-2xl xl:text-3xl">{empresa?.nome || 'Catálogo'}</strong><p className="text-[9px] uppercase tracking-[.18em] text-zinc-400 md:text-xs">Distribuidora</p></div></a>
        <form role="search" className="order-last flex w-full items-center gap-2 rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2 md:order-none md:max-w-xl md:flex-1" onSubmit={event => { event.preventDefault(); document.getElementById('produtos')?.scrollIntoView({ behavior: 'smooth' }) }}><input aria-label="Buscar produtos" className="min-w-0 flex-1 bg-transparent py-1 text-sm outline-none" placeholder="Busque por bebidas, marcas..." value={q} onChange={event => { setQ(event.target.value); setCat('Todos') }} /><button type="submit" aria-label="Pesquisar produtos" className="p-1"><Search size={21} /></button></form>
        <a href="#checkout" aria-label="Carrinho" className="relative p-2"><ShoppingCart size={25} />{count > 0 && <span className="absolute -right-1 -top-1 rounded-full bg-[var(--brand)] px-1.5 text-xs text-[var(--brand-fg)]">{count}</span>}</a>
        {menuOpen && <nav className="absolute left-0 top-14 z-50 grid gap-3 rounded-xl border border-zinc-700 bg-zinc-900 p-4 shadow-xl md:hidden">{[['#', 'Início'], ['#categorias', 'Categorias'], ['#produtos', 'Produtos']].map(([href, label]) => <a key={href} href={href} onClick={() => setMenuOpen(false)}>{label}</a>)}</nav>}
      </header>

      <section className="relative isolate -mx-4 overflow-hidden bg-[#15130e] px-5 pb-10 pt-4 md:-mx-8 md:px-12 md:pb-12 md:pt-5 xl:-mx-10 2xl:-mx-12"><div aria-hidden="true" className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_right,#70501c_0%,transparent_65%)]" />{empresa?.banner_imagem && <img src={empresa.banner_imagem} alt="" className="absolute inset-y-0 right-0 -z-10 h-full w-full object-cover object-center opacity-50 md:w-[70%] md:opacity-90 [mask-image:linear-gradient(to_right,transparent,black_45%)]" />}<div className="relative mx-auto max-w-[1200px]"><p className="mb-3 text-xs font-bold uppercase tracking-widest text-[var(--brand)]">Distribuidora de bebidas</p><h1 className="text-2xl font-black leading-tight tracking-tight md:text-4xl">{empresa?.banner_titulo || 'Sua bebida favorita,'} <span className="block text-[var(--brand)]">{empresa?.banner_destaque || 'sem sair de casa'}</span></h1><p className="mt-2 max-w-sm text-sm leading-relaxed text-zinc-300 md:text-lg">{empresa?.slogan || 'Variedade e praticidade para sua casa ou negócio.'}</p><a href="#produtos" className="mt-3 inline-flex items-center gap-2 rounded-xl bg-[var(--brand)] px-5 py-3 font-bold text-[var(--brand-fg)]"><ShoppingCart size={19} />{empresa?.banner_botao || 'Comprar agora'}</a></div></section>
      <div className="relative z-10 mx-auto -mt-6 mb-1 grid w-full max-w-5xl grid-cols-3 divide-x divide-zinc-700 rounded-xl border border-zinc-700 bg-zinc-900/95 py-2 shadow-lg backdrop-blur md:-mt-8">{[{ Icon: Truck, label: 'Entrega rápida' }, { Icon: ShieldCheck, label: 'Produtos originais' }, { Icon: CreditCard, label: 'Pagamento seguro' }].map(({ Icon, label }) => <div key={label} className="flex min-w-0 flex-col items-center justify-center gap-1 px-1 text-center text-[9px] leading-tight sm:flex-row sm:gap-2 sm:px-2 sm:text-left sm:text-sm"><Icon className="h-5 w-5 shrink-0 text-[var(--brand)] sm:h-7 sm:w-7" /><span className="whitespace-nowrap">{label}</span></div>)}</div>

      <section id="categorias" className="scroll-mt-4 py-3"><div className="mb-2 flex items-center justify-between"><h2 className="text-xl font-bold md:text-2xl">Categorias</h2><button onClick={() => setCat('Todos')} className="text-sm text-[var(--brand)]">Ver todas →</button></div><div className="flex gap-3 overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:grid lg:grid-cols-7">{categories.map(category => <button key={category.nome} onClick={() => { setCat(category.nome); document.getElementById('produtos')?.scrollIntoView({ behavior: 'smooth' }) }} className={'flex w-28 min-w-0 shrink-0 flex-col items-center gap-1 overflow-hidden rounded-xl border pb-2 text-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-zinc-500 focus-visible:outline-2 focus-visible:outline-[var(--brand)] motion-reduce:transition-none lg:w-auto ' + (cat === category.nome ? 'border-[var(--brand)] bg-zinc-800' : 'border-white/[0.07] bg-[#171719]')}><div className="relative isolate flex h-16 w-full items-center justify-center overflow-hidden md:h-20">{category.imagem_url?.split('?')[0]?.toLowerCase().endsWith('.png') ? <img src={category.imagem_url} alt="" loading="lazy" className="h-full w-full object-contain p-2" onError={event => { event.currentTarget.style.display = 'none' }} /> : <span className="absolute inset-0 -z-10 flex items-center justify-center text-4xl">{categoryIcon(category.nome)}</span>}</div><strong>{category.nome}</strong></button>)}</div></section>

      <h2 id="produtos" className="mb-2 scroll-mt-4 text-xl font-bold md:text-2xl"><span className="text-[var(--brand)]">✦</span> Produtos em destaque</h2>
      {loading ? <p>Carregando catálogo...</p> : !empresa ? <p className="rounded-2xl border-zinc-800 bg-zinc-900 p-6">Loja ainda indisponível.</p> : <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">{visibleProducts.map(product => {
        const promotionalPrice = prices[product.id]?.preco_promocional_centavos ?? product.preco_centavos
        const hasPromotion = promotionalPrice < product.preco_centavos
        return <article key={product.id} className="flex flex-col overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg motion-reduce:transition-none"><div className="flex h-24 items-center justify-center bg-[#202022] md:h-28">{product.imagem_url ? <img src={product.imagem_url} alt={product.descricao} className="h-full w-full object-contain p-3" /> : <Package size={48} className="text-zinc-500" />}</div><div className="flex flex-1 flex-col gap-2 p-3"><small className="text-zinc-400">{product.unidade}</small><h3 className="font-semibold">{product.descricao_comercial || product.descricao}</h3><div className="mt-auto">{hasPromotion && <p className="text-sm text-zinc-400"><s>{money(product.preco_centavos)}</s> <span className="ml-1 rounded bg-[var(--brand)] px-1 text-xs text-[var(--brand-fg)]">Oferta</span></p>}<strong className="text-lg text-[var(--brand)]">{money(promotionalPrice)}</strong></div><div className="flex items-center justify-between rounded-xl bg-[var(--brand)] text-[var(--brand-fg)]"><button aria-label={'Remover ' + product.descricao} className="p-3" onClick={() => change(product, -1)}><Minus size={16} /></button><span>{cart[product.id] ?? 0}</span><button aria-label={'Adicionar ' + product.descricao} disabled={(product.estoque ?? 0) < 1} className="p-3 disabled:opacity-40" onClick={() => change(product, 1)}><Plus size={16} /></button></div></div></article>
      })}</div>}

      {count > 0 && <section id="checkout" className="mt-8 space-y-4 rounded-2xl border-zinc-800 bg-zinc-900 p-5"><h2 className="text-xl font-bold">Finalizar pedido</h2>{selected.map(product => <div key={product.id} className="flex justify-between gap-3"><span>{cart[product.id]} × {product.descricao_comercial || product.descricao}</span><strong>{money((cart[product.id] ?? 0) * (prices[product.id]?.preco_promocional_centavos ?? product.preco_centavos))}</strong></div>)}<form className="grid gap-3" onSubmit={event => { event.preventDefault(); void send() }}>
        <div className="grid gap-3 md:grid-cols-2"><label>Telefone / WhatsApp<input required minLength={8} maxLength={25} type="tel" className="block w-full rounded-xl border border-zinc-700 bg-zinc-800 p-3" value={phone} onChange={event => setPhone(event.target.value)} placeholder="(00) 00000-0000" /></label><label>Nome<input required minLength={2} maxLength={120} className="block w-full rounded-xl border border-zinc-700 bg-zinc-800 p-3" value={name} onChange={event => setName(event.target.value)} /></label></div>
        <div className="grid gap-3 md:grid-cols-2"><label>Cupom (opcional)<input maxLength={32} className="block w-full rounded-xl border border-zinc-700 bg-zinc-800 p-3 uppercase" value={coupon} onChange={event => setCoupon(event.target.value.toUpperCase())} placeholder="Digite o código" /></label><label>Pagamento<select className="block w-full rounded-xl border border-zinc-700 bg-zinc-800 p-3" value={payment} onChange={event => setPayment(event.target.value)}><option value="pix">Pix</option><option value="dinheiro">Dinheiro</option><option value="cartao">Cartão na entrega</option></select></label></div>
        <fieldset className="flex flex-wrap gap-4"><legend className="mb-2 font-semibold">Como deseja receber?</legend><label><input type="radio" name="modalidade" checked={modality === 'entrega'} onChange={() => setModality('entrega')} /> Entrega</label>{delivery.retirada_ativa && <label><input type="radio" name="modalidade" checked={modality === 'retirada'} onChange={() => setModality('retirada')} /> Retirada no balcão</label>}</fieldset>
        {modality === 'entrega' && <><label>Endereço completo<input required minLength={5} maxLength={300} className="block w-full rounded-xl border border-zinc-700 bg-zinc-800 p-3" value={address} onChange={event => setAddress(event.target.value)} /></label>{delivery.modalidade === 'bairro' && <label>Bairro<select required className="block w-full rounded-xl border border-zinc-700 bg-zinc-800 p-3" value={district} onChange={event => setDistrict(event.target.value)}><option value="">Selecione o bairro</option>{delivery.bairros.map(row => <option key={row.bairro} value={row.bairro}>{row.bairro} — {money(row.taxa_centavos)}</option>)}</select></label>}</>}
        <div className="space-y-1 rounded-xl border border-zinc-700 p-4 text-sm"><div className="flex justify-between"><span>Subtotal</span><span>{money(quote?.subtotal_centavos ?? localSubtotal)}</span></div>{(quote?.desconto_promocoes_centavos ?? localPromotions) > 0 && <div className="flex justify-between"><span>Promoções</span><span>−{money(quote?.desconto_promocoes_centavos ?? localPromotions)}</span></div>}{(quote?.desconto_cupom_centavos ?? 0) > 0 && <div className="flex justify-between"><span>Cupom {quote?.cupom_codigo}</span><span>−{money(quote?.desconto_cupom_centavos ?? 0)}</span></div>}<div className="flex justify-between"><span>Entrega</span><span>{money(quote?.taxa_entrega_centavos ?? 0)}</span></div><div className="flex justify-between border-t border-zinc-700 pt-2 text-lg font-bold"><span>Total</span><span>{money(quote?.total_centavos ?? localTotal)}</span></div>{coupon && quote && !quote.cupom_codigo && <p className="text-zinc-400">As promoções deram um desconto maior; o cupom não foi acumulado.</p>}</div>
        <button disabled={busy || quoteLoading} className="rounded-xl bg-[var(--brand)] p-4 font-bold text-[var(--brand-fg)] disabled:opacity-60">{busy ? 'Enviando...' : quoteLoading ? 'Calculando...' : 'Enviar pedido'}</button>
      </form></section>}
      {msg && <p role="status" className="mt-4 rounded-xl border-zinc-800 bg-zinc-900 p-4">{msg}</p>}
      {count > 0 && <a href="#checkout" className="fixed bottom-4 left-4 right-4 z-20 mx-auto flex max-w-xl items-center justify-between rounded-2xl bg-[var(--brand)] p-4 font-bold text-[var(--brand-fg)] shadow-lg"><span className="flex items-center gap-2"><ShoppingCart size={20} />{count} itens · Ver carrinho</span>{money(quote?.total_centavos ?? localTotal)}</a>}
    </div>
  </main>
}
