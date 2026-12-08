import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Search, ShoppingBag, Plus, Minus, Truck, Package, X } from "lucide-react";
import { siteConfig } from "@/config/site";

export const Route = createFileRoute("/")({
  head: () => ({ meta: [{ title: siteConfig.name }, { name: "description", content: siteConfig.description }] }),
  component: Index,
});

type Product = { id: number; name: string; category: string; unit: string; cents: number; symbol: string };
const products: Product[] = [
  { id: 1, name: "Água mineral 500 ml", category: "Águas", unit: "Unidade", cents: 200, symbol: "💧" },
  { id: 2, name: "Refrigerante cola 2 L", category: "Refrigerantes", unit: "Unidade", cents: 999, symbol: "🥤" },
  { id: 3, name: "Suco de laranja 1 L", category: "Sucos", unit: "Unidade", cents: 1190, symbol: "🍊" },
  { id: 4, name: "Água mineral 500 ml", category: "Águas", unit: "Fardo com 12", cents: 1990, symbol: "💧" },
  { id: 5, name: "Gelo 5 kg", category: "Gelo", unit: "Pacote", cents: 1500, symbol: "🧊" },
  { id: 6, name: "Refrigerante guaraná 350 ml", category: "Refrigerantes", unit: "Caixa com 12", cents: 3990, symbol: "🥤" },
];
const categories = ["Todos", ...new Set(products.map(p => p.category))];
const money = (cents: number) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(cents / 100);
const normalize = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

function Index() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("Todos");
  const [cart, setCart] = useState<Record<number, number>>({});
  const [open, setOpen] = useState(false);
  const change = (id: number, delta: number) => setCart(old => ({ ...old, [id]: Math.max(0, (old[id] || 0) + delta) }));
  const selected = products.filter(p => (cart[p.id] || 0) > 0);
  const count = selected.reduce((sum, p) => sum + cart[p.id], 0);
  const total = selected.reduce((sum, p) => sum + cart[p.id] * p.cents, 0);
  const visible = products.filter(p => (category === "Todos" || p.category === category) && normalize(p.name + " " + p.unit).includes(normalize(query)));
  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <div className="border-b bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-5">
          <div className="flex items-center gap-3"><div className="rounded-xl bg-emerald-800 p-3 text-white"><Package size={24}/></div><div><h1 className="text-xl font-bold">{siteConfig.name}</h1><p className="text-xs text-slate-500">Distribuidora de bebidas</p></div></div>
          <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="flex items-center gap-2 rounded-xl bg-emerald-800 px-4 py-3 font-semibold text-white"><ShoppingBag size={18}/> Carrinho ({count})</button>
        </div>
      </div>
      <div className="mx-auto max-w-6xl px-4 py-6">
        <section className="rounded-3xl bg-emerald-950 p-7 text-white sm:p-12">
          <p className="mb-3 flex items-center gap-2 text-sm text-emerald-200"><Truck size={18}/> Catálogo e entregas</p>
          <h2 className="max-w-xl text-3xl font-bold sm:text-5xl">Suas bebidas, em um só lugar.</h2>
          <p className="mt-4 max-w-lg text-emerald-100">Escolha seus produtos e monte seu pedido com praticidade.</p>
          <p className="mt-5 text-xs text-emerald-200">Ambiente demonstrativo • preços e produtos fictícios</p>
        </section>
        <label className="mt-6 flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3"><Search size={20} className="text-slate-500"/><input aria-label="Buscar produtos" placeholder="O que você está procurando?" value={query} onChange={e => setQuery(e.target.value)} className="w-full bg-transparent outline-none"/></label>
        <nav aria-label="Categorias" className="my-5 flex gap-2 overflow-x-auto pb-2">{categories.map(c => <button key={c} type="button" aria-pressed={category === c} onClick={() => setCategory(c)} className={"shrink-0 rounded-full px-4 py-2 text-sm font-medium " + (category === c ? "bg-emerald-800 text-white" : "border border-slate-200 bg-white")}>{c}</button>)}</nav>
        <div className="mb-4 flex items-center justify-between"><h2 className="text-xl font-bold">Produtos</h2><span className="text-sm text-slate-500">{visible.length} produtos</span></div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {visible.map(p => <article key={p.id} className="flex flex-col rounded-2xl border border-slate-200 bg-white p-3 sm:p-4">
            <div aria-hidden="true" className="flex aspect-square items-center justify-center rounded-xl bg-emerald-50 text-6xl">{p.symbol}</div>
            <p className="mt-3 text-xs text-slate-500">{p.unit}</p><h3 className="mt-1 flex-1 font-semibold">{p.name}</h3><p className="my-3 text-lg font-bold text-emerald-800">{money(p.cents)}</p>
            {(cart[p.id] || 0) > 0 ? <div className="flex items-center justify-between rounded-xl border border-emerald-200 p-1"><button type="button" aria-label={"Remover " + p.name} onClick={() => change(p.id,-1)} className="p-2"><Minus size={18}/></button><span>{cart[p.id]}</span><button type="button" aria-label={"Adicionar " + p.name} onClick={() => change(p.id,1)} className="p-2"><Plus size={18}/></button></div> : <button type="button" onClick={() => change(p.id,1)} className="flex items-center justify-center gap-1 rounded-xl bg-emerald-800 py-2.5 text-sm font-semibold text-white"><Plus size={16}/> Adicionar</button>}
          </article>)}
        </div>
        {visible.length === 0 && <p className="py-12 text-center text-slate-500">Nenhum produto encontrado.</p>}
        {open && <section aria-label="Carrinho" className="mt-6 rounded-2xl border bg-white p-5"><div className="flex justify-between"><h2 className="text-xl font-bold">Seu carrinho</h2><button type="button" aria-label="Fechar carrinho" onClick={() => setOpen(false)}><X/></button></div>{selected.length === 0 && <p className="py-5 text-slate-500">Seu carrinho está vazio.</p>}{selected.map(p => <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 border-b py-4"><div><p className="font-medium">{p.name}</p><p className="text-sm text-slate-500">{p.unit} · {cart[p.id]} × {money(p.cents)}</p></div><div className="flex items-center gap-3"><button type="button" aria-label={"Remover " + p.name} onClick={() => change(p.id,-1)}><Minus size={18}/></button><strong>{money(p.cents * cart[p.id])}</strong><button type="button" aria-label={"Adicionar " + p.name} onClick={() => change(p.id,1)}><Plus size={18}/></button></div></div>)}<div className="mt-4 flex justify-between text-lg font-bold"><span>Subtotal</span><span>{money(total)}</span></div><p className="mt-3 text-sm text-slate-500">Finalização de pedidos será disponibilizada após a integração.</p></section>}
      </div>
    </main>
  );
}
