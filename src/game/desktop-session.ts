/** Browser-safe encrypted handoff. Session tokens never enter query strings or the database. */
export interface DesktopRequest { key: string; state: string; port: number }
export interface SessionPair { access_token: string; refresh_token: string }
export interface DesktopBridge {
  configuration(): Promise<{ origin: string }>;
  configure(origin: string): Promise<{ error?: string }>;
  signIn(): Promise<{ error?: string }>;
  takeSession(): Promise<SessionPair | null>;
  onSession(callback: () => void): () => void;
}
declare global { interface Window { arsDesktop?: DesktopBridge } }
export function parseDesktopRequest(hash: string): DesktopRequest | null {
  const p=new URLSearchParams(hash.replace(/^#/,'')),key=p.get('key')??'',state=p.get('state')??'',port=Number(p.get('port'));
  if(!/^[A-Za-z0-9_-]{43}$/.test(key)||!/^[A-Za-z0-9_-]{43}$/.test(state)||!Number.isInteger(port)||port<20000||port>=32000)return null;
  return {key,state,port};
}
const b64 = (bytes: Uint8Array) => btoa(Array.from(bytes,b=>String.fromCharCode(b)).join('')).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
export async function encryptDesktopSession(request: DesktopRequest, session: SessionPair) {
  const raw=Uint8Array.from(atob(request.key.replace(/-/g,'+').replace(/_/g,'/')+'='),c=>c.charCodeAt(0));
  const key=await crypto.subtle.importKey('raw',raw,{name:'AES-GCM'},false,['encrypt']);raw.fill(0);
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const data=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:new TextEncoder().encode(request.state)},key,new TextEncoder().encode(JSON.stringify(session)));
  return JSON.stringify({iv:b64(iv),data:b64(new Uint8Array(data))});
}
export async function returnToDesktop(request: DesktopRequest, session: SessionPair) {
  const payload=await encryptDesktopSession(request,session);
  window.location.assign(`http://127.0.0.1:${request.port}/desktop-auth/callback?state=${encodeURIComponent(request.state)}#${new URLSearchParams({payload})}`);
}
