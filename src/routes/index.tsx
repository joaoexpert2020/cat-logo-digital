import { useCatalogSession } from '@/lib/session'
import { createFileRoute } from '@tanstack/react-router'
import { useEffect, useRef, useState } from 'react'
import { empresas, produtos, login, cadastro, sair, criarPedido, type Empresa, type Produto } from '@/lib/catalog-api'
export const Route = createFileRoute('/')({component: Index})
const money = (n:number) => (n/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'})
const normalize = (s:string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
function Index(){
 const [stores,setStores]=useState<Empresa[]>([])
 const [store,setStore]=useState('')
 const [items,setItems]=useState<Produto[]>([])
 const [cart,setCart]=useState<Record<string,number>>({})
 const [query,setQuery]=useState('')
 const [category,setCategory]=useState('')
 const [session,setSession]=useCatalogSession()
 const [email,setEmail]=useState('')
 const [password,setPassword]=useState('')
 const [address,setAddress]=useState('')
 const [message,setMessage]=useState('')
 const [loading,setLoading]=useState(true)
 const [busy,setBusy]=useState(false)
 const key=useRef('')
 const lock=useRef(false)
 useEffect(()=>{let live=true; empresas().then(v=>{if(live){setStores(v);setStore(v[0]?.id||'')}}).catch(()=>{if(live)setMessage('Não foi possível carregar as distribuidoras.')}).finally(()=>{if(live)setLoading(false)});return()=>{live=false}},[])
 useEffect(()=>{if(!store)return;let live=true;setItems([]);setCart({});setCategory('');key.current='';setLoading(true);produtos(store).then(v=>{if(live)setItems(v)}).catch(()=>{if(live)setMessage('Não foi possível carregar os produtos.')}).finally(()=>{if(live)setLoading(false)});return()=>{live=false}},[store])
 const selected=items.filter(p=>cart[p.id]>0)
 const total=selected.reduce((s,p)=>s+p.preco_centavos*cart[p.id],0)
 const change=(p:Produto,d:number)=>{key.current='';setCart(old=>({...old,[p.id]:Math.max(0,Math.min(1000,Math.floor(p.estoque??0),(old[p.id]||0)+d))}))}
 async function auth(register:boolean){setBusy(true);setMessage('');try{if(register){await cadastro(email,password);setMessage('Cadastro solicitado. Confira seu e-mail e depois entre.')}else{setSession(await login(email,password));setMessage('Login realizado.')}setPassword('')}catch(e){setMessage((e as Error).message)}finally{setBusy(false)}}
 async function checkout(){if(lock.current||!session||!selected.length||address.trim().length<5)return;lock.current=true;setBusy(true);setMessage('');try{if(!key.current)key.current=crypto.randomUUID();const id=await criarPedido(session.access_token,store,key.current,address,selected.map(p=>({produto_id:p.id,quantidade:cart[p.id]})));setCart({});key.current='';setMessage('Pedido recebido: '+id+'. Aguarde a confirmação da distribuidora.')}catch(e){setMessage((e as Error).message)}finally{lock.current=false;setBusy(false)}}
 return <main className="min-h-screen bg-slate-50 text-slate-900"><div className="mx-auto max-w-6xl space-y-6 p-4 sm:p-8">
 <header className="rounded-3xl bg-emerald-950 p-8 text-white"><h1 className="text-3xl font-bold">Catálogo Digital</h1><p className="mt-2">Escolha suas bebidas e envie seu pedido.</p><a href="/meus-pedidos" className="mt-4 inline-block underline">Meus pedidos</a></header>
 <fieldset disabled={busy} className="space-y-4">
 <label className="block">Distribuidora<select className="block w-full rounded-lg border bg-white p-3" value={store} onChange={e=>setStore(e.target.value)}><option value="">Selecione</option>{stores.map(s=><option key={s.id} value={s.id}>{s.nome}</option>)}</select></label>
 <input className="w-full rounded-xl border bg-white p-3" placeholder="Buscar produtos" aria-label="Buscar produtos" value={query} onChange={e=>setQuery(e.target.value)}/>
 <select aria-label="Categoria" className="rounded-lg border bg-white p-2" value={category} onChange={e=>setCategory(e.target.value)}><option value="">Todas as categorias</option>{[...new Set(items.map(p=>p.categoria||'Outros'))].map(c=><option key={c}>{c}</option>)}</select>
 {loading?<p>Carregando…</p>:!store?<p>Nenhuma distribuidora disponível no momento.</p>:!items.length?<p>Nenhum produto publicado.</p>:null}
 <div className="grid grid-cols-2 gap-3 md:grid-cols-4">{items.filter(p=>(!category||(p.categoria||'Outros')===category)&&normalize(p.descricao).includes(normalize(query))).map(p=><article key={p.id} className="flex flex-col rounded-2xl border bg-white p-4">{p.imagem_url?<img className="aspect-square w-full rounded-xl object-contain" src={p.imagem_url} alt={p.descricao}/>:<div className="flex aspect-square items-center justify-center rounded-xl bg-emerald-50 text-4xl">📦</div>}<h2 className="mt-3 flex-1 font-semibold">{p.descricao}</h2><p>{p.unidade}</p><strong className="text-emerald-800">{money(p.preco_centavos)}</strong><div className="mt-3 flex items-center justify-between gap-2"><button className="rounded border px-3 py-2" onClick={()=>change(p,-1)} aria-label="Remover">−</button><span>{cart[p.id]||0}</span><button disabled={(cart[p.id]||0)>=Math.floor(p.estoque??0)} className="rounded bg-emerald-800 px-3 py-2 text-white disabled:opacity-40" onClick={()=>change(p,1)} aria-label="Adicionar">+</button></div>{(p.estoque??0)<1&&<small>Indisponível</small>}</article>)}</div>
 <section className="space-y-3 rounded-2xl border bg-white p-5"><h2 className="text-xl font-bold">Carrinho</h2>{selected.map(p=><p key={p.id}>{cart[p.id]} × {p.descricao} — {money(cart[p.id]*p.preco_centavos)}</p>)}<p className="font-bold">Subtotal: {money(total)}</p>
 {!session?<div className="space-y-2"><h3>Entre para enviar seu pedido</h3><input type="email" aria-label="E-mail" placeholder="E-mail" className="block w-full rounded border p-2" value={email} onChange={e=>setEmail(e.target.value)}/><input type="password" aria-label="Senha" placeholder="Senha" className="block w-full rounded border p-2" value={password} onChange={e=>setPassword(e.target.value)}/><button disabled={!email||!password} className="rounded bg-emerald-800 p-3 text-white" onClick={()=>auth(false)}>Entrar</button> <button disabled={!email||password.length<8} className="rounded border p-3" onClick={()=>auth(true)}>Criar conta</button></div>:<><p>Conectado: {session.user.email}</p><button className="underline" onClick={async()=>{try{await sair(session.access_token)}finally{setSession(null);key.current=''}}}>Sair</button><textarea aria-label="Endereço de entrega" placeholder="Endereço completo de entrega" className="block w-full rounded border p-3" value={address} onChange={e=>{setAddress(e.target.value);key.current=''}}/><p className="text-sm">Disponibilidade e condições de entrega sujeitas à confirmação.</p><button disabled={!selected.length||address.trim().length<5} className="rounded bg-emerald-800 p-3 text-white disabled:opacity-40" onClick={checkout}>Enviar pedido</button></>}
 </section></fieldset><p role="status" className="text-sm">{message}</p></div></main>
}
