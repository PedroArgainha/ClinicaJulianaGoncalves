import {useEffect,useState} from 'react';
import {Bell,BellOff} from 'lucide-react';
import {getPushStatus,type PushStatus} from '@/lib/api';
import {disableBookingPush,enableBookingPush,isInstalled,isIPhoneOrIPad,notificationWorker,supportsPush} from '@/lib/push-notifications';

export default function BookingNotifications(){
 const [status,setStatus]=useState<PushStatus|null>(null),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[active,setActive]=useState(false),[message,setMessage]=useState('');
 const installNeeded=isIPhoneOrIPad()&&!isInstalled(),supported=supportsPush();
 useEffect(()=>{
  if(!supported||installNeeded){setLoading(false);return;}
  let current=true;
  Promise.all([getPushStatus(),notificationWorker()]).then(async([configuration,worker])=>{
   const subscription=await worker.pushManager.getSubscription();
   if(!current)return;
   setStatus(configuration);
   // Reattach an already authorized browser after a new login, without asking again.
   if(configuration.enabled&&Notification.permission==='granted'&&subscription&&!configuration.subscribed){await enableBookingPush(configuration.publicKey);if(!current)return;setActive(true);}
   else setActive(configuration.enabled&&configuration.subscribed&&!!subscription&&Notification.permission==='granted');
  }).catch(()=>{if(current)setMessage('Não foi possível consultar as notificações. Volte a abrir esta página para tentar novamente.');}).finally(()=>{if(current)setLoading(false);});
  return()=>{current=false;};
 },[supported,installNeeded]);
 async function toggle(){
  if(busy||!status?.enabled)return;
  setBusy(true);setMessage('');
  try{
   if(active){await disableBookingPush();setActive(false);setMessage('Notificações desativadas neste dispositivo.');return;}
   if(Notification.permission==='denied'){setMessage('As notificações estão bloqueadas. Autorize-as nas definições deste site no navegador.');return;}
   // Must be directly triggered by the user's click for Safari/iPhone.
   const permission=await Notification.requestPermission();
   if(permission!=='granted'){setMessage('Não foi dada autorização para enviar notificações.');return;}
   await enableBookingPush(status.publicKey);setActive(true);setMessage('Vai receber um aviso quando houver uma nova marcação.');
  }catch{setMessage('Não foi possível atualizar as notificações. Tente novamente.');}finally{setBusy(false);}
 }
 return <section className="mt-8 border border-[#E6D9CA] bg-white p-5" aria-labelledby="booking-notifications-title">
  <div className="flex flex-wrap items-center justify-between gap-4">
   <div className="min-w-0"><h2 id="booking-notifications-title" className="flex items-center gap-2 text-sm font-semibold text-[#302820]"><Bell size={18} className="text-[#93714B]"/>Avisos de novas marcações</h2>
    <p className="mt-2 max-w-2xl text-xs leading-relaxed text-[#77716A]">{installNeeded?'No iPhone ou iPad, adicione este site ao ecrã principal pelo menu Partilhar e abra-o pelo ícone. Depois, ative aqui as notificações.':!supported?'Este navegador não permite notificações neste endereço. Use um navegador compatível numa ligação HTTPS.':loading?'A verificar notificações…':!status?.enabled?'As notificações ainda não estão disponíveis neste site.':active?'Notificações ativas neste dispositivo, incluindo quando não tem o site aberto.':'Receba um aviso neste dispositivo quando uma reserva for confirmada.'}</p>
   </div>
   {supported&&!installNeeded&&status?.enabled&&<button type="button" className="clinic-btn" onClick={toggle} disabled={loading||busy}>{active?<BellOff size={16}/>:<Bell size={16}/>} {busy?'A atualizar…':active?'Desativar neste dispositivo':'Ativar neste dispositivo'}</button>}
  </div>
  {message&&<p role="status" className="mt-3 text-xs leading-relaxed text-[#795A37]">{message}</p>}
 </section>;
}
