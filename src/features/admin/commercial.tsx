import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { Pencil, Plus, Save, Trash2, X } from 'lucide-react'
import { z } from 'zod'
import { request, uploadImagem, type ConfigEntrega, type Cupom, type Produto, type Promocao, type TaxaBairro } from '@/lib/catalog-api'

const money = (n: number) => (n / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const cents = (value: string) => Math.round(Number(value.replace(',', '.')) * 100)
const localDate = (value: string | null) => value ? new Date(new Date(value).getTime() - new Date(value).getTimezoneOffset() * 60000).toISOString().slice(0, 16) : ''
const isoDate = (value: string) => value ? new Date(value).toISOString() : null
const input = 'mt-1 w-full rounded-lg border border-input bg-background px-3 py-2 text-foreground outline-none focus:ring-2 focus:ring-ring'
const button = 'inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2 font-semibold text-primary-foreground disabled:opacity-50'
const secondary = 'inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-foreground hover:bg-accent'

type Props = { token: string; company: string; notify: (message: string) => void }
type FrameProps = { title: string; description: string; children: ReactNode }
function Frame({ title, description, children }: FrameProps) {
  return <section className="space-y-4 rounded-2xl border border-border bg-card p-4 text-card-foreground md:p-5"><div><h3 className="text-xl font-bold">{title}</h3><p className="mt-1 text-sm text-muted-foreground">{description}</p></div>{children}</section>
}
function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="block text-sm font-medium">{label}{children}</label>
}
function useRemote(load: () => Promise<void>, notify: (message: string) => void) {
  const [busy, setBusy] = useState(false)
  const run = useCallback(async (operation: () => Promise<void>) => {
    setBusy(true)
    try { await operation() } catch (error) { notify(error instanceof Error ? error.message : 'Não foi possível concluir a operação.') } finally { setBusy(false) }
  }, [notify])
  useEffect(() => { void run(load) }, [load, run])
  return { busy, run }
}

const emptyCoupon = (company: string) => ({ empresa_id: company, codigo: '', tipo: 'percentual' as const, valor_centavos: 0, percentual: 10, validade_inicio: new Date().toISOString(), validade_fim: null, minimo_centavos: 0, limite_usos: null, acumular_promocoes: false, ativo: true })
export function CouponManager({ token, company, notify }: Props) {
  const [rows, setRows] = useState<Cupom[]>([])
  const [form, setForm] = useState<Omit<Cupom, 'id'> & { id?: string }>(emptyCoupon(company))
  const load = useCallback(async () => { setRows(await request<Cupom[]>('/rest/v1/cupons?select=*&empresa_id=eq.' + encodeURIComponent(company) + '&order=criado_em.desc', {}, token)) }, [company, token])
  const { busy, run } = useRemote(load, notify)
  const submit = (event: FormEvent) => { event.preventDefault(); void run(async () => {
    const parsed = z.object({ codigo: z.string().trim().regex(/^[A-Za-z0-9_-]{3,32}$/, 'Use de 3 a 32 letras, números, hífen ou underline.'), percentual: z.number().min(0).max(100), valor_centavos: z.number().int().nonnegative() }).parse(form)
    if (form.tipo === 'fixo' && form.valor_centavos < 1) throw new Error('Informe o valor do cupom.')
    if (form.tipo === 'percentual' && form.percentual <= 0) throw new Error('Informe um percentual maior que zero.')
    const payload = { ...parsed, empresa_id: company, validade_fim: form.validade_fim, codigo: parsed.codigo.toUpperCase() }
    if (form.id) await request('/rest/v1/cupons?id=eq.' + form.id + '&empresa_id=eq.' + company, { method: 'PATCH', body: JSON.stringify(payload) }, token)
    else await request('/rest/v1/cupons', { method: 'POST', body: JSON.stringify(payload) }, token)
    setForm(emptyCoupon(company)); await load(); notify('Cupom salvo.')
  }) }
  const edit = (row: Cupom) => setForm({ ...row })
  const remove = (row: Cupom) => { if (window.confirm('Excluir o cupom ' + row.codigo + '?')) void run(async () => { await request('/rest/v1/cupons?id=eq.' + row.id + '&empresa_id=eq.' + company, { method: 'DELETE' }, token); await load(); notify('Cupom excluído.') }) }
  return <Frame title="Cupons de desconto" description="Desconto fixo ou percentual, validade, pedido mínimo e limite de uso. Por padrão, o sistema escolhe o maior desconto entre cupom e promoções."><form onSubmit={submit} className="grid gap-3 rounded-xl border border-border p-4 md:grid-cols-2 xl:grid-cols-4">
    <Field label="Código"><input required maxLength={32} className={input} value={form.codigo} onChange={e => setForm({ ...form, codigo: e.target.value.toUpperCase() })} /></Field>
    <Field label="Tipo"><select className={input} value={form.tipo} onChange={e => setForm({ ...form, tipo: e.target.value as 'fixo' | 'percentual', valor_centavos: 0, percentual: 0 })}><option value="percentual">Percentual</option><option value="fixo">Valor fixo</option></select></Field>
    {form.tipo === 'fixo' ? <Field label="Desconto (R$)"><input required min="0.01" step="0.01" type="number" className={input} value={form.valor_centavos / 100} onChange={e => setForm({ ...form, valor_centavos: cents(e.target.value) })} /></Field> : <Field label="Desconto (%)"><input required min="0.01" max="100" step="0.01" type="number" className={input} value={form.percentual} onChange={e => setForm({ ...form, percentual: Number(e.target.value) })} /></Field>}
    <Field label="Pedido mínimo (R$)"><input type="number" min="0" step="0.01" className={input} value={form.minimo_centavos / 100} onChange={e => setForm({ ...form, minimo_centavos: cents(e.target.value) })} /></Field>
    <Field label="Início da validade"><input required type="datetime-local" className={input} value={localDate(form.validade_inicio)} onChange={e => setForm({ ...form, validade_inicio: new Date(e.target.value).toISOString() })} /></Field>
    <Field label="Fim da validade (opcional)"><input type="datetime-local" className={input} value={localDate(form.validade_fim)} onChange={e => setForm({ ...form, validade_fim: isoDate(e.target.value) })} /></Field>
    <Field label="Limite de usos (vazio = ilimitado)"><input type="number" min="1" step="1" className={input} value={form.limite_usos ?? ''} onChange={e => setForm({ ...form, limite_usos: e.target.value ? Number(e.target.value) : null })} /></Field>
    <div className="flex flex-col justify-center gap-2 text-sm"><label><input type="checkbox" checked={form.ativo} onChange={e => setForm({ ...form, ativo: e.target.checked })} /> Ativo</label><label><input type="checkbox" checked={form.acumular_promocoes} onChange={e => setForm({ ...form, acumular_promocoes: e.target.checked })} /> Acumular com promoções</label></div>
    <div className="flex gap-2 md:col-span-2 xl:col-span-4"><button disabled={busy} className={button}><Save size={17} />{form.id ? 'Salvar alterações' : 'Criar cupom'}</button>{form.id && <button type="button" className={secondary} onClick={() => setForm(emptyCoupon(company))}><X size={17} />Cancelar</button>}</div>
  </form><div className="grid gap-3 md:grid-cols-2">{rows.map(row => <article key={row.id} className="rounded-xl border border-border p-4"><div className="flex items-start justify-between gap-2"><div><strong className="text-lg">{row.codigo}</strong><p>{row.tipo === 'fixo' ? money(row.valor_centavos) : row.percentual + '%'} · mínimo {money(row.minimo_centavos)}</p><p className="text-sm text-muted-foreground">Até {row.validade_fim ? new Date(row.validade_fim).toLocaleString('pt-BR') : 'sem prazo'} · {row.limite_usos ?? '∞'} usos</p><p className="text-sm">{row.ativo ? 'Ativo' : 'Inativo'} · {row.acumular_promocoes ? 'Acumula' : 'Não acumula'}</p></div><div className="flex gap-1"><button aria-label={'Editar ' + row.codigo} className={secondary} onClick={() => edit(row)}><Pencil size={16} /></button><button aria-label={'Excluir ' + row.codigo} className={secondary} onClick={() => remove(row)}><Trash2 size={16} /></button></div></div></article>)}</div>{!rows.length && !busy && <p className="text-muted-foreground">Nenhum cupom cadastrado.</p>}</Frame>
}

const emptyPromotion = (company: string) => ({ empresa_id: company, nome: '', escopo: 'produto' as const, produto_id: '', categoria: null, tipo: 'percentual' as const, valor_centavos: 0, percentual: 10, vigencia_inicio: new Date().toISOString(), vigencia_fim: null, ativo: true })
export function PromotionManager({ token, company, products, categories, notify }: Props & { products: Produto[]; categories: string[] }) {
  const [rows, setRows] = useState<Promocao[]>([])
  const [form, setForm] = useState<Omit<Promocao, 'id' | 'produto_id'> & { id?: string; produto_id: string }>(emptyPromotion(company))
  const load = useCallback(async () => { setRows(await request<Promocao[]>('/rest/v1/promocoes?select=*&empresa_id=eq.' + encodeURIComponent(company) + '&order=criado_em.desc', {}, token)) }, [company, token])
  const { busy, run } = useRemote(load, notify)
  const submit = (event: FormEvent) => { event.preventDefault(); void run(async () => {
    if (form.nome.trim().length < 2) throw new Error('Informe o nome da promoção.')
    if (form.escopo === 'produto' && !form.produto_id) throw new Error('Selecione um produto.')
    if (form.escopo === 'categoria' && !form.categoria) throw new Error('Selecione uma categoria.')
    if (form.tipo === 'fixo' && form.valor_centavos < 1 || form.tipo === 'percentual' && form.percentual <= 0) throw new Error('Informe um desconto válido.')
    const payload = { ...form, empresa_id: company, produto_id: form.escopo === 'produto' ? form.produto_id : null, categoria: form.escopo === 'categoria' ? form.categoria : null }
    if (form.id) await request('/rest/v1/promocoes?id=eq.' + form.id + '&empresa_id=eq.' + company, { method: 'PATCH', body: JSON.stringify(payload) }, token)
    else await request('/rest/v1/promocoes', { method: 'POST', body: JSON.stringify(payload) }, token)
    setForm(emptyPromotion(company)); await load(); notify('Promoção salva.')
  }) }
  const remove = (row: Promocao) => { if (window.confirm('Excluir a promoção ' + row.nome + '?')) void run(async () => { await request('/rest/v1/promocoes?id=eq.' + row.id + '&empresa_id=eq.' + company, { method: 'DELETE' }, token); await load(); notify('Promoção excluída.') }) }
  return <Frame title="Promoções" description="Ofertas por produto ou categoria. Quando houver mais de uma, vale apenas a maior por item."><form onSubmit={submit} className="grid gap-3 rounded-xl border border-border p-4 md:grid-cols-2 xl:grid-cols-4">
    <Field label="Nome"><input required maxLength={120} className={input} value={form.nome} onChange={e => setForm({ ...form, nome: e.target.value })} /></Field>
    <Field label="Aplicar a"><select className={input} value={form.escopo} onChange={e => setForm({ ...form, escopo: e.target.value as 'produto' | 'categoria' })}><option value="produto">Produto</option><option value="categoria">Categoria</option></select></Field>
    {form.escopo === 'produto' ? <Field label="Produto"><select required className={input} value={form.produto_id} onChange={e => setForm({ ...form, produto_id: e.target.value })}><option value="">Selecione</option>{products.map(p => <option key={p.id} value={p.id}>{p.descricao_comercial || p.descricao}</option>)}</select></Field> : <Field label="Categoria"><select required className={input} value={form.categoria ?? ''} onChange={e => setForm({ ...form, categoria: e.target.value })}><option value="">Selecione</option>{categories.map(c => <option key={c}>{c}</option>)}</select></Field>}
    <Field label="Tipo"><select className={input} value={form.tipo} onChange={e => setForm({ ...form, tipo: e.target.value as 'fixo' | 'percentual', valor_centavos: 0, percentual: 0 })}><option value="percentual">Percentual</option><option value="fixo">Valor fixo por unidade</option></select></Field>
    {form.tipo === 'fixo' ? <Field label="Desconto por unidade (R$)"><input required min="0.01" step="0.01" type="number" className={input} value={form.valor_centavos / 100} onChange={e => setForm({ ...form, valor_centavos: cents(e.target.value) })} /></Field> : <Field label="Desconto (%)"><input required min="0.01" max="100" step="0.01" type="number" className={input} value={form.percentual} onChange={e => setForm({ ...form, percentual: Number(e.target.value) })} /></Field>}
    <Field label="Início"><input required type="datetime-local" className={input} value={localDate(form.vigencia_inicio)} onChange={e => setForm({ ...form, vigencia_inicio: new Date(e.target.value).toISOString() })} /></Field>
    <Field label="Fim (opcional)"><input type="datetime-local" className={input} value={localDate(form.vigencia_fim)} onChange={e => setForm({ ...form, vigencia_fim: isoDate(e.target.value) })} /></Field>
    <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.ativo} onChange={e => setForm({ ...form, ativo: e.target.checked })} /> Promoção ativa</label>
    <div className="flex gap-2 md:col-span-2 xl:col-span-4"><button disabled={busy} className={button}><Save size={17} />{form.id ? 'Salvar alterações' : 'Criar promoção'}</button>{form.id && <button type="button" className={secondary} onClick={() => setForm(emptyPromotion(company))}><X size={17} />Cancelar</button>}</div>
  </form><div className="grid gap-3 md:grid-cols-2">{rows.map(row => { const product = products.find(p => p.id === row.produto_id); const original = product?.preco_centavos; const discount = row.tipo === 'fixo' ? row.valor_centavos : Math.round((original ?? 0) * row.percentual / 100); return <article key={row.id} className="rounded-xl border border-border p-4"><div className="flex justify-between gap-2"><div><strong>{row.nome}</strong><p>{product?.descricao || row.categoria} · {row.tipo === 'fixo' ? money(row.valor_centavos) : row.percentual + '%'}</p>{original !== undefined && <p className="text-sm"><s>{money(original)}</s> → <strong>{money(Math.max(0, original - discount))}</strong></p>}<p className="text-sm text-muted-foreground">{new Date(row.vigencia_inicio).toLocaleString('pt-BR')} até {row.vigencia_fim ? new Date(row.vigencia_fim).toLocaleString('pt-BR') : 'sem prazo'} · {row.ativo ? 'Ativa' : 'Inativa'}</p></div><div className="flex h-fit gap-1"><button aria-label={'Editar promoção ' + row.nome} className={secondary} onClick={() => setForm({ ...row, produto_id: row.produto_id ?? '' })}><Pencil size={16} /></button><button aria-label={'Excluir promoção ' + row.nome} className={secondary} onClick={() => remove(row)}><Trash2 size={16} /></button></div></div></article>})}</div>{!rows.length && !busy && <p className="text-muted-foreground">Nenhuma promoção cadastrada.</p>}</Frame>
}

export function DeliveryManager({ token, company, notify }: Props) {
  const [config, setConfig] = useState<ConfigEntrega>({ empresa_id: company, modalidade: 'fixa', taxa_fixa_centavos: 0, retirada_ativa: true, frete_gratis_ativo: false, frete_gratis_minimo_centavos: null })
  const [rows, setRows] = useState<TaxaBairro[]>([])
  const [bairro, setBairro] = useState('')
  const [taxa, setTaxa] = useState(0)
  const load = useCallback(async () => {
    const filter = 'empresa_id=eq.' + encodeURIComponent(company)
    const [configs, bairros] = await Promise.all([request<ConfigEntrega[]>('/rest/v1/configuracoes_entrega?select=*&' + filter, {}, token), request<TaxaBairro[]>('/rest/v1/taxas_bairro?select=*&' + filter + '&order=bairro', {}, token)])
    if (configs[0]) setConfig(configs[0]); setRows(bairros)
  }, [company, token])
  const { busy, run } = useRemote(load, notify)
  const saveConfig = () => void run(async () => {
    if (config.frete_gratis_ativo && config.frete_gratis_minimo_centavos === null) throw new Error('Informe o mínimo para frete grátis.')
    await request('/rest/v1/configuracoes_entrega?on_conflict=empresa_id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates' }, body: JSON.stringify({ ...config, empresa_id: company, atualizado_em: new Date().toISOString() }) }, token)
    notify('Configuração de entrega salva.')
  })
  const add = (event: FormEvent) => { event.preventDefault(); void run(async () => { await request('/rest/v1/taxas_bairro', { method: 'POST', body: JSON.stringify({ empresa_id: company, bairro: bairro.trim(), taxa_centavos: taxa, ativo: true }) }, token); setBairro(''); setTaxa(0); await load(); notify('Bairro adicionado.') }) }
  const update = (row: TaxaBairro) => void run(async () => { await request('/rest/v1/taxas_bairro?id=eq.' + row.id + '&empresa_id=eq.' + company, { method: 'PATCH', body: JSON.stringify({ bairro: row.bairro, taxa_centavos: row.taxa_centavos, ativo: row.ativo }) }, token); await load(); notify('Taxa do bairro salva.') })
  const remove = (row: TaxaBairro) => { if (window.confirm('Excluir a taxa de ' + row.bairro + '?')) void run(async () => { await request('/rest/v1/taxas_bairro?id=eq.' + row.id + '&empresa_id=eq.' + company, { method: 'DELETE' }, token); await load(); notify('Bairro excluído.') }) }
  return <Frame title="Entrega e retirada" description="Configure taxa única ou por bairro, retirada no balcão e frete grátis por valor mínimo após descontos."><div className="grid gap-3 rounded-xl border border-border p-4 md:grid-cols-2 xl:grid-cols-4">
    <Field label="Cálculo da entrega"><select className={input} value={config.modalidade} onChange={e => setConfig({ ...config, modalidade: e.target.value as 'fixa' | 'bairro' })}><option value="fixa">Taxa fixa</option><option value="bairro">Por bairro</option></select></Field>
    {config.modalidade === 'fixa' && <Field label="Taxa fixa (R$)"><input type="number" min="0" step="0.01" className={input} value={config.taxa_fixa_centavos / 100} onChange={e => setConfig({ ...config, taxa_fixa_centavos: cents(e.target.value) })} /></Field>}
    <Field label="Mínimo para frete grátis (R$)"><input type="number" min="0" step="0.01" className={input} value={(config.frete_gratis_minimo_centavos ?? 0) / 100} onChange={e => setConfig({ ...config, frete_gratis_minimo_centavos: cents(e.target.value) })} /></Field>
    <div className="flex flex-col justify-center gap-2 text-sm"><label><input type="checkbox" checked={config.retirada_ativa} onChange={e => setConfig({ ...config, retirada_ativa: e.target.checked })} /> Permitir retirada</label><label><input type="checkbox" checked={config.frete_gratis_ativo} onChange={e => setConfig({ ...config, frete_gratis_ativo: e.target.checked })} /> Ativar frete grátis</label></div>
    <button disabled={busy} className={button} onClick={saveConfig}><Save size={17} />Salvar entrega</button>
  </div>{config.modalidade === 'bairro' && <><form onSubmit={add} className="flex flex-wrap items-end gap-2 rounded-xl border border-border p-4"><Field label="Novo bairro"><input required minLength={2} maxLength={100} className={input} value={bairro} onChange={e => setBairro(e.target.value)} /></Field><Field label="Taxa (R$)"><input required type="number" min="0" step="0.01" className={input} value={taxa / 100} onChange={e => setTaxa(cents(e.target.value))} /></Field><button disabled={busy} className={button}><Plus size={17} />Adicionar</button></form><div className="space-y-2">{rows.map(row => <div key={row.id} className="flex flex-wrap items-end gap-2 rounded-xl border border-border p-3"><Field label="Bairro"><input className={input} value={row.bairro} onChange={e => setRows(v => v.map(x => x.id === row.id ? { ...x, bairro: e.target.value } : x))} /></Field><Field label="Taxa (R$)"><input type="number" min="0" step="0.01" className={input} value={row.taxa_centavos / 100} onChange={e => setRows(v => v.map(x => x.id === row.id ? { ...x, taxa_centavos: cents(e.target.value) } : x))} /></Field><label className="pb-3 text-sm"><input type="checkbox" checked={row.ativo} onChange={e => setRows(v => v.map(x => x.id === row.id ? { ...x, ativo: e.target.checked } : x))} /> Ativo</label><button className={secondary} onClick={() => update(row)}><Save size={16} />Salvar</button><button aria-label={'Excluir bairro ' + row.bairro} className={secondary} onClick={() => remove(row)}><Trash2 size={16} /></button></div>)}</div></>}</Frame>
}

const emptyProduct = { descricao: '', descricao_comercial: '', categoria_comercial: '', codigo_erp: '', unidade: 'UN', preco: '', estoque: '0', imagem_url: null as string | null, ativo: true }
export function ManualProductManager({ token, company, categories, notify, onChanged }: Props & { categories: string[]; onChanged: () => Promise<void> }) {
  const [form, setForm] = useState(emptyProduct)
  const [editing, setEditing] = useState<string | null>(null)
  const [open, setOpen] = useState(false)
  const [version, setVersion] = useState(0)
  const [busy, setBusy] = useState(false)
  const run = async (operation: () => Promise<void>) => { setBusy(true); try { await operation() } catch (error) { notify(error instanceof Error ? error.message : 'Não foi possível salvar o produto.') } finally { setBusy(false) } }
  const submit = (event: FormEvent) => { event.preventDefault(); void run(async () => {
    const parsed = z.object({ descricao: z.string().trim().min(2).max(160), codigo_erp: z.string().trim().min(1).max(80), descricao_comercial: z.string().trim().max(1000), categoria_comercial: z.string().trim().min(1).max(100), preco: z.number().positive(), estoque: z.number().int().nonnegative(), unidade: z.string().trim().min(1).max(10) }).parse({ ...form, preco: cents(form.preco), estoque: Number(form.estoque) })
    const payload = { empresa_id: company, descricao: parsed.descricao, descricao_comercial: parsed.descricao_comercial || null, categoria_comercial: parsed.categoria_comercial, codigo_erp: editing ? undefined : 'MANUAL-' + crypto.randomUUID(), sku: parsed.codigo_erp, unidade: parsed.unidade, preco_centavos: parsed.preco, estoque: parsed.estoque, imagem_url: form.imagem_url, ativo: form.ativo, ativo_erp: true, origem: 'manual' }
    if (editing) await request('/rest/v1/produtos?id=eq.' + editing + '&empresa_id=eq.' + company + '&origem=eq.manual', { method: 'PATCH', body: JSON.stringify(payload) }, token)
    else await request('/rest/v1/produtos', { method: 'POST', body: JSON.stringify(payload) }, token)
    setForm(emptyProduct); setEditing(null); setOpen(false); setVersion(v => v + 1); await onChanged(); notify('Produto manual salvo.')
  }) }
  return <Frame title="Cadastro manual de produtos" description="Produtos manuais têm SKU próprio e não alteram nem são substituídos pela sincronização do ERP."><button className={button} onClick={() => { setOpen(v => !v); setEditing(null); setForm(emptyProduct) }}><Plus size={17} />Novo produto manual</button>{open && <form onSubmit={submit} className="grid gap-3 rounded-xl border border-border p-4 md:grid-cols-2 xl:grid-cols-3">
    <Field label="Nome"><input required maxLength={160} className={input} value={form.descricao} onChange={e => setForm({ ...form, descricao: e.target.value })} /></Field>
    <Field label="SKU"><input required maxLength={80} className={input} value={form.codigo_erp} onChange={e => setForm({ ...form, codigo_erp: e.target.value })} /></Field>
    <Field label="Categoria"><input required list="categorias-manuais" className={input} value={form.categoria_comercial} onChange={e => setForm({ ...form, categoria_comercial: e.target.value })} /><datalist id="categorias-manuais">{categories.map(c => <option key={c}>{c}</option>)}</datalist></Field>
    <Field label="Preço (R$)"><input required type="number" min="0.01" step="0.01" className={input} value={form.preco} onChange={e => setForm({ ...form, preco: e.target.value })} /></Field>
    <Field label="Estoque"><input required type="number" min="0" step="1" className={input} value={form.estoque} onChange={e => setForm({ ...form, estoque: e.target.value })} /></Field>
    <Field label="Unidade"><input required maxLength={10} className={input} value={form.unidade} onChange={e => setForm({ ...form, unidade: e.target.value })} /></Field>
    <div className="md:col-span-2 xl:col-span-3"><Field label="Descrição"><textarea maxLength={1000} className={input} value={form.descricao_comercial} onChange={e => setForm({ ...form, descricao_comercial: e.target.value })} /></Field></div>
    <div><Field label="Imagem do produto"><input type="file" accept="image/jpeg,image/png,image/webp" className={input} onChange={e => { const file = e.target.files?.[0]; if (file) void run(async () => { const url = await uploadImagem(token, company, file); setForm(v => ({ ...v, imagem_url: url })) }) }} /></Field>{form.imagem_url && <img src={form.imagem_url} alt="Prévia do produto" className="mt-2 h-28 w-28 rounded-lg object-contain" />}</div>
    <label className="flex items-center gap-2"><input type="checkbox" checked={form.ativo} onChange={e => setForm({ ...form, ativo: e.target.checked })} /> Produto ativo no catálogo</label>
    <div className="flex gap-2 md:col-span-2 xl:col-span-3"><button disabled={busy} className={button}><Save size={17} />{editing ? 'Salvar produto' : 'Cadastrar produto'}</button><button type="button" className={secondary} onClick={() => setOpen(false)}>Cancelar</button></div>
  </form>}<ManualProductList version={version} token={token} company={company} notify={notify} onChanged={onChanged} onEdit={product => { setEditing(product.id); setOpen(true); setForm({ descricao: product.descricao, descricao_comercial: product.descricao_comercial || '', categoria_comercial: product.categoria_comercial || product.categoria || '', codigo_erp: product.sku || product.codigo_erp, unidade: product.unidade, preco: (product.preco_centavos / 100).toString(), estoque: String(product.estoque ?? 0), imagem_url: product.imagem_url, ativo: product.ativo }) }} /></Frame>
}
function ManualProductList({ version, token, company, notify, onChanged, onEdit }: Props & { version: number; onChanged: () => Promise<void>; onEdit: (product: Produto) => void }) {
  const [rows, setRows] = useState<Produto[]>([])
  const load = useCallback(async () => { setRows(await request<Produto[]>('/rest/v1/produtos?select=*&empresa_id=eq.' + encodeURIComponent(company) + '&origem=eq.manual&order=descricao', {}, token)) }, [company, token, version])
  const { busy, run } = useRemote(load, notify)
  const remove = (row: Produto) => { if (window.confirm('Excluir o produto manual ' + row.descricao + '?')) void run(async () => { await request('/rest/v1/produtos?id=eq.' + row.id + '&empresa_id=eq.' + company + '&origem=eq.manual', { method: 'DELETE' }, token); await onChanged(); await load(); notify('Produto manual excluído.') }) }
  return <div className="space-y-2">{busy && <p className="text-sm text-muted-foreground">Carregando produtos manuais…</p>}{rows.map(row => <div key={row.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border p-3"><div><strong>{row.descricao}</strong><p className="text-sm text-muted-foreground">SKU {row.sku || row.codigo_erp} · {money(row.preco_centavos)} · estoque {row.estoque} · {row.ativo ? 'ativo' : 'inativo'}</p></div><div className="flex gap-2"><button className={secondary} onClick={() => onEdit(row)}><Pencil size={16} />Editar</button><button className={secondary} onClick={() => remove(row)}><Trash2 size={16} />Excluir</button></div></div>)}{!rows.length && !busy && <p className="text-sm text-muted-foreground">Nenhum produto manual cadastrado.</p>}</div>
}
