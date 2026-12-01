import React,{useEffect,useRef,useState,useCallback} from "react";
import {createClient} from "@supabase/supabase-js";
import {validToolsOAuthDestination} from "./auth-route.js";
import {CORE_API,identityRequest,verifyToolsSession} from "./identity-api.js";
const supabase=createClient("https://ldliraxelqftisjofwgv.supabase.co","sb_publishable_cpxxQyXcEYEy3mwWAaTG9w_QNFg9tC9",{auth:{flowType:"pkce",detectSessionInUrl:true,persistSession:true,autoRefreshToken:true,storageKey:"jenlow-tools-auth-v1"}});
export function useToolsIdentity(){
  const [account,setAccount]=useState(null),[error,setError]=useState(""),[busy,setBusy]=useState(true);
  const token=useRef(null),tokenOwner=useRef(null),providerOwner=useRef(null),generation=useRef(0),lastActivity=useRef(0),pending=useRef(null),loggingOut=useRef(false);
  const clear=useCallback(()=>{generation.current++;token.current=null;tokenOwner.current=null;providerOwner.current=null;setAccount(null);},[]);
  const verify=useCallback(async(session)=>{
    if(loggingOut.current)return;
    const seq=++generation.current;
    if(!session){clear();setBusy(false);return;}
    if(providerOwner.current!==session.user?.id){token.current=null;tokenOwner.current=null;setAccount(null);}
    try{
      const confirmed=await supabase.auth.getUser(session.access_token);
      if(confirmed.error||!confirmed.data?.user||confirmed.data.user.id!==session.user?.id||confirmed.data.user.is_anonymous||!confirmed.data.user.email)throw Error("identity_unavailable");
      const data=await verifyToolsSession({...session,user:confirmed.data.user});
      if(seq!==generation.current)return;
      token.current=data.token;tokenOwner.current=data.account.id;providerOwner.current=session.user.id;setAccount(data.account);setError("");
    }catch(e){
      if(seq!==generation.current)return;
      token.current=null;tokenOwner.current=null;providerOwner.current=null;setAccount(null);setError(e.message||"identity_unavailable");
      if(e.message==="session_revoked_or_inactive")await supabase.auth.signOut({scope:"local"});
    }finally{if(seq===generation.current)setBusy(false);}
  },[clear]);
  const refresh=useCallback(async()=>{
    if(loggingOut.current||pending.current)return pending.current;
    const revision=generation.current;
    const work=(async()=>{try{const {data,error}=await supabase.auth.getSession();if(revision!==generation.current||loggingOut.current)return;if(error)throw error;await verify(data.session);}catch{if(revision===generation.current){clear();setError("identity_unavailable");setBusy(false);}}})();
    pending.current=work;try{await work;}finally{if(pending.current===work)pending.current=null;}
  },[clear,verify]);
  useEffect(()=>{
    let mounted=true;
    const {data}=supabase.auth.onAuthStateChange((event,session)=>{
      if(!mounted)return;
      if(event==="SIGNED_OUT"){clear();setBusy(false);return;}
      if(session&&providerOwner.current&&providerOwner.current!==session.user?.id){clear();setBusy(true);}
      if(event!=="INITIAL_SESSION")setTimeout(()=>{if(mounted&&!loggingOut.current)void verify(session);},0);
    });
    void refresh();
    const timer=setInterval(()=>{if(document.visibilityState==="visible")void refresh();},10*60*1000);
    const visible=()=>{if(document.visibilityState==="visible")void refresh();};
    const activity=()=>{if(!token.current||Date.now()-lastActivity.current<30000)return;lastActivity.current=Date.now();void identityRequest("/core/session/activity",token.current,"POST").catch(()=>void refresh());};
    document.addEventListener("visibilitychange",visible);window.addEventListener("pointerdown",activity);window.addEventListener("keydown",activity);
    return()=>{mounted=false;generation.current++;pending.current=null;data.subscription.unsubscribe();clearInterval(timer);document.removeEventListener("visibilitychange",visible);window.removeEventListener("pointerdown",activity);window.removeEventListener("keydown",activity);};
  },[clear,refresh,verify]);
  async function signIn(email,password){setBusy(true);setError("");try{const {data,error}=await supabase.auth.signInWithPassword({email:email.trim(),password});if(error)throw Error("sign_in_failed");await verify(data.session);}catch(e){setError(e.message||"sign_in_failed");setBusy(false);}}
  async function google(){setBusy(true);setError("");try{
    const callback=window.location.origin+"/";
    const {data,error}=await supabase.auth.signInWithOAuth({provider:"google",options:{redirectTo:callback,skipBrowserRedirect:true}});
    if(error||!data?.url||!validToolsOAuthDestination(data.url,"https://ldliraxelqftisjofwgv.supabase.co",callback))throw Error("google_sign_in_failed");
    window.location.assign(data.url);
  }catch(e){setError(e.message||"google_sign_in_failed");setBusy(false);}}
  async function register(name,email,password){
    setBusy(true);setError("");
    try{const {data,error}=await supabase.auth.signUp({email:email.trim().toLowerCase(),password,options:{data:{display_name:name.trim()},emailRedirectTo:window.location.origin+"/"}});
      if(error)throw Error("registration_failed");if(data.session)await verify(data.session);return {confirmation:!data.session};
    }catch(e){setError(e.message||"registration_failed");return null;}finally{setBusy(false);}
  }
  async function signOut(){loggingOut.current=true;setBusy(true);const current=token.current;clear();let ok=!current;
    try{if(current)ok=(await identityRequest("/core/session/revoke",current,"POST")).ok===true;}catch{ok=false;}
    try{const r=await supabase.auth.signOut({scope:"local"});if(r.error)ok=false;}catch{ok=false;}
    loggingOut.current=false;setBusy(false);setError(ok?"":"remote_revocation_unconfirmed");
  }
  function apiToken(){return account&&tokenOwner.current===account.id?token.current:null;}
  function apiDenied(usedToken){if(usedToken&&token.current===usedToken){clear();setError("identity_unavailable");}}
  async function studioRequest(method,body){const usedToken=apiToken();if(!usedToken)throw Error('not_authenticated');const r=await fetch(CORE_API+'/tools/studios/workspace',{method,headers:{Authorization:'Bearer '+usedToken,Accept:'application/json',...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{}),cache:'no-store',signal:AbortSignal.timeout(15000)});const result=await r.json().catch(()=>({}));if(r.status===401||r.status===403)apiDenied(usedToken);if(!r.ok||!result.data)throw Error(result.error?.code||'studio_http_'+r.status);return result.data;}
  return {account,error,busy,signIn,google,register,signOut,studioRequest,apiToken,apiDenied,retry:refresh};
}
