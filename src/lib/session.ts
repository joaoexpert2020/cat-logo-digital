import { useEffect, useState } from 'react'
import { renovar, type Session } from './catalog-api'
const storageKey='catalogo.session.v1'
let pending:Promise<Session|null>|null=null
export function readSession():Session|null {
 if(typeof window==='undefined')return null
 try{return JSON.parse(sessionStorage.getItem(storageKey)||'null') as Session|null}catch{return null}
}
export function saveSession(s:Session|null){
 if(typeof window==='undefined')return
 if(s)sessionStorage.setItem(storageKey,JSON.stringify(s));else sessionStorage.removeItem(storageKey)
 window.dispatchEvent(new Event('catalogo-session'))
}
export async function validSession():Promise<Session|null>{
 const s=readSession()
 if(!s)return null
 if(s.expires_at&&s.expires_at>Date.now()/1000+90)return s
 if(!pending)pending=renovar(s.refresh_token).then(next=>{if(readSession()?.refresh_token!==s.refresh_token)return readSession();saveSession(next);return next}).catch(()=>{if(readSession()?.refresh_token===s.refresh_token)saveSession(null);return null}).finally(()=>{pending=null})
 return pending
}
export function useCatalogSession(){
 const [session,setSession]=useState<Session|null>(null)
 useEffect(()=>{
  let active=true
  const sync=()=>{if(active)setSession(readSession())}
  const refresh=()=>{void validSession().then(()=>sync())}
  window.addEventListener('catalogo-session',sync)
  window.addEventListener('focus',refresh)
  refresh()
  const timer=window.setInterval(refresh,30000)
  return()=>{active=false;window.clearInterval(timer);window.removeEventListener('catalogo-session',sync);window.removeEventListener('focus',refresh)}
 },[])
 return [session,saveSession] as const
}
