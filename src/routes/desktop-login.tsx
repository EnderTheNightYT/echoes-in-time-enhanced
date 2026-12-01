import { createFileRoute, Link } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { GoogleSignInButton } from '@/components/GoogleSignInButton';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { lovable } from '@/integrations/lovable';
import { parseDesktopRequest, returnToDesktop, type DesktopRequest } from '@/game/desktop-session';
const KEY='ars_anima_desktop_attempt';
export const Route=createFileRoute('/desktop-login')({
 ssr:false,
 head:()=>({meta:[{title:'Ars Anima — Conectar cuenta de PC'},{name:'description',content:'Conecta tu cuenta Google al ejecutable de Ars Anima y sincroniza tu progreso.'},{property:'og:title',content:'Ars Anima — Conectar cuenta de PC'},{property:'og:description',content:'Acceso seguro desde el navegador para la edición Windows de Ars Anima.'},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary'}]}),
 component:DesktopLogin,
});
function DesktopLogin(){
 const [request,setRequest]=useState<DesktopRequest|null>(null),[error,setError]=useState(''),[name,setName]=useState(''),[busy,setBusy]=useState(false);
 useEffect(()=>{
  const incoming=parseDesktopRequest(location.hash);
  if(incoming){sessionStorage.setItem(KEY,JSON.stringify({hash:location.hash,expires:Date.now()+300000}));history.replaceState(null,'',location.pathname);setRequest(incoming);}
  else{try{const saved=JSON.parse(sessionStorage.getItem(KEY)??'null');if(saved?.expires>Date.now())setRequest(parseDesktopRequest(saved.hash));}catch{}}
  const refresh=()=>void supabase.auth.getUser().then(({data})=>setName(data.user?.email??data.user?.user_metadata?.['full_name']??''));refresh();
  const {data}=supabase.auth.onAuthStateChange(()=>{setTimeout(refresh,0);});return()=>data.subscription.unsubscribe();
 },[]);
 const login=async()=>{setBusy(true);setError('');try{const r=await lovable.auth.signInWithOAuth('google',{redirect_uri:`${location.origin}/desktop-login`});if(r.error)setError('No se pudo conectar Google. Inténtalo de nuevo.');}catch{setError('No se pudo conectar Google.');}finally{setBusy(false);}};
 const finish=async()=>{if(!request)return;setBusy(true);try{const {data:user,error:e}=await supabase.auth.getUser();if(e||!user.user)throw new Error();const {data}=await supabase.auth.getSession();if(!data.session)throw new Error();await returnToDesktop(request,{access_token:data.session.access_token,refresh_token:data.session.refresh_token});sessionStorage.removeItem(KEY);}catch{setError('La sesión venció. Inicia sesión nuevamente.');setBusy(false);}};
 return <main className="min-h-screen bg-background text-foreground flex flex-col items-center justify-center gap-5 px-5">
  <h1 className="font-gothic text-3xl text-primary">ARS ANIMA · PC</h1>
  {!request?<><p>Abre esta página desde «Continuar con Google» en el ejecutable.</p><Link to="/">Volver al juego</Link></>:<>
   {name?<><p>Cuenta: {name}</p><Button disabled={busy} onClick={()=>void finish()}>Conectar esta cuenta al juego de PC</Button><Button variant="ghost" onClick={()=>void supabase.auth.signOut()}>Cambiar de cuenta</Button></>:<GoogleSignInButton disabled={busy} onClick={()=>void login()}/>}
   {error&&<p role="alert" className="text-destructive">{error}</p>}
  </>}
 </main>;
}
