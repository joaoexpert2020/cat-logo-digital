import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { LayoutDashboard, Package, ShoppingBag, Truck, RefreshCw, Settings, Search, ArrowLeft } from "lucide-react";

export const Route = createFileRoute("/admin")({ component: Admin });
const sections = [
  { name: "Visão geral", icon: LayoutDashboard },
  { name: "Produtos", icon: Package },
  { name: "Pedidos", icon: ShoppingBag },
  { name: "Entregas", icon: Truck },
  { name: "Integração ERP", icon: RefreshCw },
  { name: "Configurações", icon: Settings },
] as const;
type Section = typeof sections[number]["name"];
const demo = [
  { code: "DEMO-001", name: "Água mineral 500 ml", category: "Águas", unit: "Unidade", price: 2 },
  { code: "DEMO-002", name: "Refrigerante cola 2 L", category: "Refrigerantes", unit: "Unidade", price: 9.99 },
  { code: "DEMO-003", name: "Suco de laranja 1 L", category: "Sucos", unit: "Unidade", price: 11.9 },
  { code: "DEMO-004", name: "Água mineral 500 ml", category: "Águas", unit: "Fardo com 12", price: 19.9 },
  { code: "DEMO-005", name: "Gelo 5 kg", category: "Gelo", unit: "Pacote", price: 15 },
  { code: "DEMO-006", name: "Refrigerante guaraná 350 ml", category: "Refrigerantes", unit: "Caixa com 12", price: 39.9 },
];
const money = (value: number) => value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
function Admin() {
  const [section, setSection] = useState<Section>("Visão geral");
  const [search, setSearch] = useState("");
  const [hidden, setHidden] = useState<string[]>([]);
  const filtered = demo.filter(p => (p.name + " " + p.code + " " + p.category).toLowerCase().includes(search.toLowerCase()));
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 lg:flex">
      <aside className="border-b bg-emerald-950 p-5 text-white lg:w-64 lg:shrink-0">
        <div className="mb-6 flex items-center gap-3"><Package/><div className="font-bold">Catálogo Digital<p className="text-xs font-normal text-emerald-200">Administração</p></div></div>
        <nav aria-label="Administração" className="flex gap-2 overflow-x-auto lg:flex-col">{sections.map(({name,icon: Icon}) => <button key={name} type="button" aria-pressed={section===name} onClick={()=>setSection(name)} className={"flex shrink-0 items-center gap-3 rounded-lg px-3 py-3 text-left text-sm "+(section===name?"bg-emerald-800 text-white":"text-emerald-100 hover:bg-emerald-900")}><Icon size={18}/>{name}</button>)}</nav>
        <a href="/" className="mt-6 flex items-center gap-2 text-sm text-emerald-200"><ArrowLeft size={16}/> Voltar ao catálogo</a>
      </aside>
      <section className="min-w-0 flex-1 p-4 sm:p-8">
        <div className="mb-6 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">Protótipo público sem autenticação. Dados fictícios; alterações locais não são persistidas nem afetam o catálogo.</div>
        <h1 className="text-2xl font-bold">{section}</h1>
        {section==="Visão geral" && <><p className="mt-2 text-slate-500">Resumo do ambiente demonstrativo.</p><div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{[{label:"Produtos de exemplo",value:demo.length},{label:"Visíveis no protótipo",value:demo.length-hidden.length},{label:"Pedidos reais",value:0},{label:"Entregas reais",value:0}].map(item=><div key={item.label} className="rounded-xl border bg-white p-5"><p className="text-sm text-slate-500">{item.label}</p><p className="mt-3 text-3xl font-bold">{item.value}</p></div>)}</div><div className="mt-6 rounded-xl border bg-white p-5"><h2 className="font-semibold">Integração ERP</h2><p className="mt-2 text-sm text-slate-500">Não configurada. Nenhum dado real recebido.</p><button type="button" onClick={()=>setSection("Integração ERP")} className="mt-4 rounded-lg bg-emerald-800 px-4 py-2 text-sm text-white">Ver integração</button></div></>}
        {section==="Produtos" && <><p className="mt-2 text-sm text-slate-500">Código, descrição, unidade e preço serão provenientes do ERP. Visibilidade será gerenciada no catálogo.</p><label className="my-5 flex items-center gap-2 rounded-lg border bg-white p-3"><Search size={18}/><input aria-label="Buscar produtos" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Buscar código ou descrição" className="w-full outline-none"/></label><div className="overflow-x-auto rounded-xl border bg-white"><table className="w-full text-left text-sm"><thead className="bg-slate-100 text-slate-600"><tr>{["Código","Descrição","Categoria","Unidade","Preço","Estoque","Visibilidade"].map(h=><th key={h} className="whitespace-nowrap p-4">{h}</th>)}</tr></thead><tbody>{filtered.map(p=><tr key={p.code} className="border-t"><td className="p-4">{p.code}</td><td className="p-4 font-medium">{p.name}</td><td className="p-4">{p.category}</td><td className="p-4">{p.unit}</td><td className="whitespace-nowrap p-4">{money(p.price)}</td><td className="p-4">Não integrado</td><td className="p-4"><label className="flex items-center gap-2"><input type="checkbox" checked={!hidden.includes(p.code)} onChange={()=>setHidden(old=>old.includes(p.code)?old.filter(c=>c!==p.code):[...old,p.code])}/>{hidden.includes(p.code)?"Oculto":"Visível"}</label></td></tr>)}</tbody></table>{!filtered.length&&<p className="p-5 text-slate-500">Nenhum produto encontrado.</p>}</div></>}
        {section==="Integração ERP" && <div className="mt-6 rounded-xl border bg-white p-5"><h2 className="font-semibold">Conexão não configurada</h2><p className="mt-2 text-sm text-slate-500">O futuro integrador local enviará dados por HTTPS. Nenhuma conexão direta ao MariaDB será feita pelo navegador.</p><dl className="mt-5 space-y-3 text-sm">{["Última sincronização","Produtos importados","Atualização de preços","Atualização de estoque","Pedidos enviados"].map(label=><div key={label} className="flex justify-between border-b pb-3"><dt>{label}</dt><dd className="text-slate-500">Não disponível</dd></div>)}</dl></div>}
        {(section==="Pedidos"||section==="Entregas"||section==="Configurações")&&<div className="mt-6 rounded-xl border bg-white p-8 text-center text-slate-500">Módulo ainda não implementado.</div>}
      </section>
    </div>
  );
}
