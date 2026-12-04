import {useState,type FormEvent} from 'react';
import {Navigate,useNavigate} from 'react-router-dom';
import {Button} from '@/components/ui/button';
import {Field,Input,Notice} from '@/components/ui/field';
import {login,verifyLogin,resendCode,recoverAccess,type Account} from '@/lib/api';
import {useAuth} from '@/lib/auth';
export default function Login(){
 const {session,loading,signIn}=useAuth(),navigate=useNavigate();
 const [email,setEmail]=useState(''),[password,setPassword]=useState(''),[challenge,setChallenge]=useState(''),[code,setCode]=useState(''),[remember,setRemember]=useState(false),[recovery,setRecovery]=useState(false),[message,setMessage]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false),[resendAt,setResendAt]=useState(0);
 if(loading)return <p role="status" className="p-6">A verificar sessão…</p>;
 if(session)return <Navigate to="/painel" replace/>;
 const enter=(account:Account)=>{signIn(account);navigate('/painel',{replace:true});};
 async function submit(event:FormEvent){event.preventDefault();setError('');setMessage('');setBusy(true);try{
  if(recovery){setMessage((await recoverAccess(email)).message);}
  else if(challenge){enter((await verifyLogin(challenge,code,remember)).account);}
  else {const result=await login(email,password);setPassword('');if(result.account)enter(result.account);else{setChallenge(result.challengeId);setResendAt(Date.now()+60000);}}
 }catch(e){setError((e as Error).message);}finally{setBusy(false);}}
 async function resend(){setBusy(true);setError('');try{if(Date.now()<resendAt)throw new Error('Aguarde 60 segundos antes de pedir outro código.');await resendCode(challenge);setResendAt(Date.now()+60000);setMessage('Enviámos um novo código. O anterior deixou de ser válido.');}catch(e){setError((e as Error).message);}finally{setBusy(false);}}
 return <div className="mx-auto max-w-md px-6 py-14 md:py-20">{(recovery||challenge)?<><h1 className="mb-3 text-3xl font-semibold uppercase tracking-wide">{recovery?'Recuperar acesso':'Confirmar acesso'}</h1><p className="mb-8 font-light text-muted-foreground">{challenge?'Introduza o código enviado para o seu email. É válido durante cinco minutos.':'Receba instruções para definir uma nova palavra-passe.'}</p></>:<h1 className="sr-only">Iniciar sessão</h1>}
 <form onSubmit={submit} className="rounded-none bg-white border border-border p-6 md:p-8">
 {!challenge&&<Field label="Email"><Input type="email" autoComplete="username" value={email} onChange={e=>setEmail(e.target.value)} maxLength={255} required/></Field>}
 {!challenge&&!recovery&&<Field label="Palavra-passe"><Input type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} required maxLength={200}/></Field>}
 {challenge&&<><Field label="Código de verificação"><Input autoFocus inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} value={code} onChange={e=>setCode(e.target.value.replace(/\D/g,''))} required/></Field><label className="mb-5 flex gap-2 text-sm text-neutral-600"><input type="checkbox" checked={remember} onChange={e=>setRemember(e.target.checked)}/>Confiar neste dispositivo durante 60 dias</label><p className="mb-5 text-xs text-muted-foreground">Use esta opção apenas num dispositivo pessoal.</p></>}
 {message&&<p role="status" className="mb-4 text-sm text-[#795A37]">{message}</p>}{error&&<Notice>{error}</Notice>}
 <Button type="submit" className="w-full rounded-none bg-[#93714B] text-white hover:bg-[#795A37] hover:text-white" disabled={busy}>{busy?'A aguardar…':recovery?'Enviar instruções':challenge?'Confirmar código':'Entrar'}</Button>
 {challenge&&<button type="button" disabled={busy} className="mt-4 text-sm text-[#795A37] underline" onClick={()=>void resend()}>Reenviar código</button>}
 <button type="button" disabled={busy} className="mt-4 block text-sm text-[#795A37] underline" onClick={()=>{setRecovery(!recovery&&!challenge);setChallenge('');setCode('');setPassword('');setError('');setMessage('');}}>{challenge||recovery?'Voltar ao início de sessão':'Esqueci-me da palavra-passe'}</button>
 </form></div>;
}
