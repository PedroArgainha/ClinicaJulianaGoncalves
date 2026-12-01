import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import assert from 'node:assert/strict';
const handlers={},shown=[],messages=[],navigations=[];
let focused=0,opened=0,claimed=0;
const client={url:'https://clinic.example/painel',postMessage:data=>messages.push(data),navigate:async url=>navigations.push(url),focus:async()=>{focused++;}};
const self={location:{origin:'https://clinic.example'},addEventListener:(name,fn)=>handlers[name]=fn,skipWaiting:async()=>{},registration:{showNotification:async(title,options)=>shown.push({title,options})},clients:{claim:async()=>{claimed++;},matchAll:async()=>[client],openWindow:async url=>{opened++;navigations.push(url);}}};
runInNewContext(readFileSync(new URL('../frontend/public/booking-notifications-sw.js',import.meta.url),'utf8'),{self,URL});
async function invoke(name,event={}){let done;handlers[name]({...event,waitUntil:promise=>{done=promise;}});await done;}
await invoke('activate');assert.equal(claimed,1);
await invoke('push',{data:{json:()=>({title:'CUSTOMER NAME',body:'PRIVATE DATA',url:'https://evil.example',tag:'booking-push-42'})}});
assert.equal(shown[0].title,'Nova marcação');assert.equal(shown[0].options.tag,'booking-push-42');assert.ok(!JSON.stringify(shown).includes('PRIVATE DATA'));assert.equal(messages[0].type,'clinica:new-booking');
await invoke('notificationclick',{notification:{close:()=>{}}});assert.equal(focused,1);assert.equal(opened,0);assert.equal(navigations[0],'https://clinic.example/painel/reservas');
client.url='https://clinic.example/servicos';await invoke('notificationclick',{notification:{close:()=>{}}});assert.equal(opened,1);
await invoke('push',{data:{json:()=>{throw new Error('Malformed payload');}}});assert.equal(shown.length,2);assert.equal(shown[1].title,'Nova marcação');
console.log('PASS worker activation, generic private-safe notifications, refresh message, fixed same-origin click target, existing backoffice focus/new window and malformed payload fallback.');
