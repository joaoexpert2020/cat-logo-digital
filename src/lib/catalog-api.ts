const base = 'https://teoxnazresynifnfvcud.supabase.co'
const key = 'sb_publishable_it88FHTmxof2z8FKCPsgiQ_6VJVLmUZ'
export type Session = { access_token: string; refresh_token: string; expires_at?: number; user: { id: string; email?: string } }
export type Empresa = { id: string; nome: string; slug: string; logo_url: string|null; tema: string; slogan: string|null; banner_imagem:string|null; banner_titulo:string|null; banner_destaque:string|null; banner_botao:string|null }
export type Produto = { id: string; empresa_id: string; codigo_erp: string; descricao: string; categoria: string | null; unidade: string; preco_centavos: number; estoque: number | null; ativo: boolean; ativo_erp: boolean; imagem_url: string | null; descricao_comercial:string|null; categoria_comercial:string|null }
export async function request<T>(path: string, init: RequestInit = {}, token?: string): Promise<T> {
  const headers = new Headers(init.headers)
  headers.set('apikey', key)
  headers.set('Content-Type', 'application/json')
  if (token) headers.set('Authorization', 'Bearer ' + token)
  const res = await fetch(base + path, { ...init, headers })
  const body = await res.text()
  if (!res.ok) throw new Error('Falha na operação (' + res.status + '). Verifique os dados e tente novamente.')
  return (body ? JSON.parse(body) : undefined) as T
}
export const login = (email: string, password: string) => request<Session>('/auth/v1/token?grant_type=password', {method:'POST',body:JSON.stringify({email,password})})
export const cadastro = (email: string, password: string) => request<{session?:Session;access_token?:string}>('/auth/v1/signup',{method:'POST',body:JSON.stringify({email,password})})
export const renovar = (refresh_token: string) => request<Session>('/auth/v1/token?grant_type=refresh_token',{method:'POST',body:JSON.stringify({refresh_token})})
export const sair = (token:string) => request<void>('/auth/v1/logout',{method:'POST'},token)
export const empresas = () => request<Empresa[]>('/rest/v1/empresas?select=id,nome,slug,logo_url,tema,slogan,banner_imagem,banner_titulo,banner_destaque,banner_botao&ativo=eq.true&order=nome')
export const produtos = (empresa:string) => request<Produto[]>('/rest/v1/produtos?select=id,empresa_id,codigo_erp,descricao,categoria,unidade,preco_centavos,estoque,ativo,ativo_erp,imagem_url,descricao_comercial,categoria_comercial&empresa_id=eq.'+encodeURIComponent(empresa)+'&ativo=eq.true&ativo_erp=eq.true&order=descricao')
export const criarPedido = (token:string, empresa:string, chave:string, endereco:string, itens:{produto_id:string;quantidade:number}[]) => request<string>('/rest/v1/rpc/criar_pedido',{method:'POST',body:JSON.stringify({p_empresa:empresa,p_chave:chave,p_endereco:endereco,p_itens:itens})},token)
export const avancarPedido = (token:string,id:string,status:string,referencia:string|null=null,entregador:string|null=null) => request<void>('/rest/v1/rpc/avancar_pedido',{method:'POST',body:JSON.stringify({p_id:id,p_status:status,p_referencia:referencia,p_entregador:entregador})},token)

export async function uploadImagem(token:string,empresa:string,file:File):Promise<string>{
 const ext:Record<string,string>={'image/jpeg':'jpg','image/png':'png','image/webp':'webp'}
 if(!ext[file.type]||file.size>5242880||!file.size)throw new Error('Selecione JPG, PNG ou WEBP de até 5 MB.')
 const path=encodeURIComponent(empresa)+'/'+crypto.randomUUID()+'.'+ext[file.type]
 const form=new FormData();form.append('file',file)
 const res=await fetch(base+'/storage/v1/object/catalogo-imagens/'+path,{method:'POST',headers:{apikey:key,Authorization:'Bearer '+token,'x-upsert':'false'},body:form})
 if(!res.ok)throw new Error('Não foi possível enviar a imagem ('+res.status+').')
 return base+'/storage/v1/object/public/catalogo-imagens/'+path
}
