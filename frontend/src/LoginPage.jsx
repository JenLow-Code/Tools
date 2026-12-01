import React,{useState} from "react";
import "./login.css";
const translations={
 fr:["Bienvenue !","Bienvenue sur JenLow","Se connecter à JenLow Tools","Créer mon compte","Nom","Adresse e-mail","Mot de passe","Confirmer le mot de passe","Se connecter","Première fois ? Créer un compte","Déjà un compte ? Se connecter","ou","Continuer avec Google","Accueil","Vérification de la session…","Connexion impossible. Vérifiez vos identifiants.","Indiquez votre nom et confirmez un mot de passe d’au moins 8 caractères.","Compte créé. Confirmez votre adresse e-mail pour vous connecter.","Mon profil Tools","Compte JenLow vérifié · Profil Tools actif","Se déconnecter","Réessayer la vérification","Changer de compte","Déconnexion locale ; révocation serveur non confirmée.","Création du compte impossible. Vérifiez vos informations."],
 en:["Welcome!","Welcome to JenLow","Sign in to JenLow Tools","Create my account","Name","Email address","Password","Confirm password","Sign in","First time? Create an account","Already have an account? Sign in","or","Continue with Google","Home","Verifying your session…","Sign-in unsuccessful. Check your credentials.","Enter your name and confirm a password of at least 8 characters.","Account created. Confirm your email to sign in.","My Tools profile","Verified JenLow account · Active Tools profile","Sign out","Retry verification","Switch account","Signed out locally; server revocation unconfirmed.","Account creation failed. Check your details."],
 de:["Willkommen!","Willkommen bei JenLow","Bei JenLow Tools anmelden","Konto erstellen","Name","E-Mail-Adresse","Passwort","Passwort bestätigen","Anmelden","Zum ersten Mal? Konto erstellen","Bereits ein Konto? Anmelden","oder","Mit Google fortfahren","Startseite","Sitzung wird überprüft…","Anmeldung fehlgeschlagen. Prüfe deine Zugangsdaten.","Gib deinen Namen ein und bestätige ein Passwort mit mindestens 8 Zeichen.","Konto erstellt. Bestätige deine E-Mail-Adresse.","Mein Tools-Profil","Verifiziertes JenLow-Konto · Aktives Tools-Profil","Abmelden","Überprüfung wiederholen","Konto wechseln","Lokal abgemeldet; Server-Widerruf nicht bestätigt.","Konto konnte nicht erstellt werden. Prüfe deine Angaben."],
 pt:["Bem-vindo!","Bem-vindo ao JenLow","Iniciar sessão no JenLow Tools","Criar a minha conta","Nome","Endereço de e-mail","Palavra-passe","Confirmar palavra-passe","Iniciar sessão","Primeira vez? Criar conta","Já tem conta? Iniciar sessão","ou","Continuar com Google","Início","A verificar a sessão…","Não foi possível iniciar sessão. Verifique os dados.","Introduza o nome e confirme uma palavra-passe de pelo menos 8 caracteres.","Conta criada. Confirme o e-mail para iniciar sessão.","O meu perfil Tools","Conta JenLow verificada · Perfil Tools ativo","Terminar sessão","Repetir verificação","Mudar de conta","Sessão local encerrada; revogação no servidor não confirmada.","Não foi possível criar a conta. Verifique os dados."]
};
function GoogleMark(){return <svg aria-hidden="true" width="18" height="18" viewBox="0 0 48 48"><path fill="#4285F4" d="M43.61 24.46c0-1.36-.12-2.67-.35-3.93H24v7.45h11a9.4 9.4 0 0 1-4.08 6.17v5h6.61c3.86-3.56 6.08-8.8 6.08-14.69z"/><path fill="#34A853" d="M24 44c5.51 0 10.13-1.83 13.51-4.85l-6.61-5c-1.83 1.23-4.18 1.97-6.9 1.97-5.33 0-9.85-3.6-11.47-8.44H5.72v5.15A20 20 0 0 0 24 44z"/><path fill="#FBBC05" d="M12.53 27.68A12 12 0 0 1 11.9 24c0-1.27.22-2.51.63-3.68v-5.15H5.72A20 20 0 0 0 4 24c0 3.23.62 6.23 1.72 8.83l6.81-5.15z"/><path fill="#EA4335" d="M24 11.88c3 0 5.68 1.03 7.8 3.06l5.86-5.86A19.2 19.2 0 0 0 24 4 20 20 0 0 0 5.72 15.17l6.81 5.15C14.15 15.48 18.67 11.88 24 11.88z"/></svg>;}
export function LoginPage({identity,locale,onBack}){
 const c=translations[locale]||translations.en;
 const [register,setRegister]=useState(false),[name,setName]=useState(""),[email,setEmail]=useState(""),[password,setPassword]=useState(""),[confirm,setConfirm]=useState(""),[message,setMessage]=useState(""),[confirmed,setConfirmed]=useState(false);
 const error=identity.error?(identity.error==="remote_revocation_unconfirmed"?c[23]:identity.error==="registration_failed"?c[24]:c[15]):"";
 async function submit(e){e.preventDefault();if(identity.busy)return;setMessage("");
   if(register&&(!name.trim()||password.length<8||password!==confirm)){setMessage(c[16]);return;}
   const p=password;setPassword("");setConfirm("");
   if(register){const result=await identity.register(name,email,p);if(result?.confirmation)setConfirmed(true);}else await identity.signIn(email,p);
 }
 const toggle=()=>{setRegister(v=>!v);setPassword("");setConfirm("");setMessage("");setConfirmed(false);};
 return <main className="tools-auth-page">
   {onBack&&identity.account&&<button type="button" className="tools-auth-back" onClick={onBack}>‹ {c[13]}</button>}
   <div className="tools-auth-outer"><section className="tools-auth-panel" aria-label="JenLow Tools">
     <div className="tools-auth-brand" aria-label="JenLow Tools"><span>JenLow</span><strong>Tools</strong></div>
     {identity.account?<><h1>{c[18]}</h1><p className="tools-auth-lead">{c[19]}</p><p>{identity.account.email}</p><button className="tools-auth-button secondary" disabled={identity.busy} onClick={()=>void identity.signOut()}>{c[20]}</button></>:
     confirmed?<><h1>{c[1]}</h1><p role="status" className="tools-auth-lead">{c[17]}</p><button className="tools-auth-button" onClick={()=>{setConfirmed(false);setRegister(false);}}>{c[8]}</button></>:
     <><h1>{register?c[1]:c[0]}</h1><p className="tools-auth-lead">{register?c[3]:c[2]}</p>
     <form className="tools-auth-form" onSubmit={submit}>
       {register&&<input aria-label={c[4]} placeholder={c[4]} autoComplete="name" required value={name} onChange={e=>setName(e.target.value)}/>}
       <input aria-label={c[5]} placeholder={c[5]} type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)}/>
       <input aria-label={c[6]} placeholder={c[6]} type="password" autoComplete={register?"new-password":"current-password"} minLength={register?8:undefined} required value={password} onChange={e=>setPassword(e.target.value)}/>
       {register&&<input aria-label={c[7]} placeholder={c[7]} type="password" autoComplete="new-password" required value={confirm} onChange={e=>setConfirm(e.target.value)}/>}
       {message&&<p role="alert" className="tools-auth-error">{message}</p>}
       <button className="tools-auth-button" type="submit" disabled={identity.busy}>{register?c[3]:c[8]}</button>
     </form>
     <button type="button" className="tools-auth-link" disabled={identity.busy} onClick={toggle}>{register?c[10]:c[9]}</button>
     <div className="tools-auth-separator"><span/>{c[11]}<span/></div>
     <button className="tools-auth-button secondary" disabled={identity.busy} onClick={()=>void identity.google()}><GoogleMark/>{c[12]}</button></>}
     {identity.busy&&<p role="status" className="tools-auth-lead">{c[14]}</p>}
     {error&&<><p role="alert" className="tools-auth-error">{error}</p>{!identity.account&&<><button className="tools-auth-button secondary" disabled={identity.busy} onClick={()=>void identity.retry()}>{c[21]}</button><button className="tools-auth-button secondary" disabled={identity.busy} onClick={()=>void identity.signOut()}>{c[22]}</button></>}</>}
   </section></div>
 </main>;
}
