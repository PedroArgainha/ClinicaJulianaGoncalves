import {useEffect,useState,type FormEvent} from 'react';
import {Link} from 'react-router-dom';
import {setAccessPassword} from '@/lib/api';
import {Button} from '@/components/ui/button';
import {Field,Input,Notice} from '@/components/ui/field';
export default function ActivateAccess(){
 const [link]=useState(()=>new URLSearchParams(window.location.hash.slice(1)));const token=link.get('token')??'',invitation=link.get('tipo')==='convite';
 const [password,setPassword]=useState(''),[confirm,setConfirm]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false),[done,setDone]=useState(false);
 useEffect(()=>{window.history.replaceState(null,'',window.location.pathname);},[]);
 async function submit(event:FormEvent){event.preventDefault();if(password!==confirm){setError('As palavras-passe não coincidem.');return;}setError('');setBusy(true);try{await setAccessPassword(token,password,invitation);setPassword('');setConfirm('');setDone(true);}catch(e){setError((e as Error).message);}finally{setBusy(false);}}
 return <div className="mx-auto max-w-md px-6 py-16"><h1 className="mb-6 text-2xl font-semibold">{invitation?'Ativar acesso':'Nova palavra-passe'}</h1>{done?<><p role="status" className="mb-5">A sua palavra-passe foi definida. Inicie sessão e confirme o código enviado por email.</p><Button asChild><Link to="/entrada">Iniciar sessão</Link></Button></>:!token?<p role="alert">Abra o endereço completo que recebeu no email.</p>:<form className="border border-border bg-white p-6" onSubmit={submit}><p className="mb-5 text-sm text-neutral-500">Use pelo menos 12 caracteres. Prefira uma frase longa e única.</p><Field label="Palavra-passe"><Input type="password" autoComplete="new-password" minLength={12} maxLength={72} value={password} onChange={e=>setPassword(e.target.value)} required/></Field><Field label="Confirmar palavra-passe"><Input type="password" autoComplete="new-password" minLength={12} maxLength={72} value={confirm} onChange={e=>setConfirm(e.target.value)} required/></Field>{error&&<Notice>{error}</Notice>}<Button className="w-full" disabled={busy}>{busy?'A guardar…':'Guardar palavra-passe'}</Button></form>}</div>;
}
