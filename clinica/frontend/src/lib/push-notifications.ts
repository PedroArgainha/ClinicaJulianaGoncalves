import {subscribePush,unsubscribePush} from './api';
let registration:Promise<ServiceWorkerRegistration>|undefined;
export const supportsPush=()=>window.isSecureContext&&'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window;
export const isIPhoneOrIPad=()=>/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
export const isInstalled=()=>window.matchMedia('(display-mode: standalone)').matches||Boolean((navigator as Navigator&{standalone?:boolean}).standalone);
export function notificationWorker(){
 return registration??=navigator.serviceWorker.register('/booking-notifications-sw.js',{scope:'/',updateViaCache:'none'}).then(()=>navigator.serviceWorker.ready).catch(error=>{registration=undefined;throw error;});
}
function applicationKey(value:string):Uint8Array<ArrayBuffer>{
 const decoded=atob(value.replace(/-/g,'+').replace(/_/g,'/')+'='.repeat((4-value.length%4)%4));
 return Uint8Array.from(decoded,char=>char.charCodeAt(0));
}
export async function enableBookingPush(publicKey:string){
 const worker=await notificationWorker();
 let subscription=await worker.pushManager.getSubscription();
 const key=applicationKey(publicKey),previous=subscription?.options.applicationServerKey;
 if(subscription&&previous&&!key.every((byte,index)=>byte===new Uint8Array(previous)[index])){
  await unsubscribePush();await subscription.unsubscribe();subscription=null;
 }
 const created=!subscription;
 subscription??=await worker.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key});
 try{await subscribePush(subscription.toJSON());}catch(error){if(created)await subscription.unsubscribe().catch(()=>false);throw error;}
}
export async function disableBookingPush(){
 // Stop server delivery first, even if the browser can no longer unsubscribe locally.
 await unsubscribePush();
 const worker=await notificationWorker(),subscription=await worker.pushManager.getSubscription();
 if(subscription)await subscription.unsubscribe();
 const notifications=await worker.getNotifications();notifications.forEach(notification=>notification.close());
}
