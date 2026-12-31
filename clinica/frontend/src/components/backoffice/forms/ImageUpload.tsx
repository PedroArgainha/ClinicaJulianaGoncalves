import { useRef, useState } from 'react';
import { Camera, ImagePlus, Loader2, Trash2, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { uploadImage } from '@/lib/api';
import { useAuth } from '@/lib/auth';

/** Carregamento e pré-visualização comuns aos serviços e aos banners. */
export default function ImageUpload({ value, onChange, disabled = false, onBusyChange, label = 'Imagem' }: {
  value: string;
  onChange: (url: string) => void;
  disabled?: boolean;
  onBusyChange?: (busy: boolean) => void;
  label?: string;
}) {
  const {session,endExpiredSession}=useAuth();
  const input=useRef<HTMLInputElement>(null);
  const [busy,setBusy]=useState(false);
  const [drag,setDrag]=useState(false);
  const [error,setError]=useState('');
  // O aviso junto à imagem pode ficar fora do ecrã em janelas com scroll.
  function fail(message: string) {setError(message);toast.error('Não foi possível alterar a imagem',{description:message});}
  async function choose(file?: File) {
    if(!file || disabled || busy || !session) return;
    // Alguns sistemas não indicam o tipo dos WebP: nesse caso conta a extensão. O servidor confirma o conteúdo.
    const accepted=file.type?['image/png','image/jpeg','image/gif','image/webp'].includes(file.type):/\.(png|jpe?g|gif|webp)$/i.test(file.name);
    if(!accepted || file.size>8*1024*1024) {fail('Escolha uma imagem PNG, JPG, GIF ou WebP até 8 MB.');return;}
    setBusy(true);onBusyChange?.(true);setError('');
    try {onChange(await uploadImage(session.token,file));}
    catch(cause) {fail((cause as Error).message);if((cause as {status?:number}).status===401)endExpiredSession();}
    finally {setBusy(false);onBusyChange?.(false);}
  }
  return <div className="space-y-2">
    {value ? <div className="relative overflow-hidden rounded-[10px] border border-neutral-200 bg-neutral-50">
      <img src={value} alt={`Pré-visualização: ${label}`} className="h-48 w-full object-cover"/>
      {!disabled && <div className="absolute bottom-2 right-2 flex gap-2">
        <button type="button" disabled={busy} onClick={()=>input.current?.click()} className="flex items-center gap-1 bg-white px-3 py-2 text-xs text-[#795A37]"><ImagePlus size={14}/>Alterar</button>
        <button type="button" disabled={busy} onClick={()=>{onChange('');setError('');}} className="flex items-center gap-1 bg-white px-3 py-2 text-xs text-[#795A37]"><Trash2 size={14}/>Remover</button>
      </div>}
    </div> : disabled ? <div className="flex min-h-[100px] flex-col items-center justify-center gap-2 border-2 border-dashed border-neutral-200 bg-white p-6 text-xs text-neutral-400"><Camera size={28}/>Sem imagem</div>
      : <button type="button" disabled={busy} aria-label={`Carregar ${label.toLowerCase()}`} onClick={()=>input.current?.click()}
        onDragOver={e=>{e.preventDefault();setDrag(true);}} onDragLeave={()=>setDrag(false)} onDrop={e=>{e.preventDefault();setDrag(false);void choose(e.dataTransfer.files[0]);}}
        className={`flex min-h-[140px] w-full flex-col items-center justify-center gap-2 rounded-[10px] border-2 border-dashed bg-white p-6 text-center ${drag?'border-[#93714B]':'border-neutral-300 hover:border-[#93714B]'}`}>
        {busy?<Loader2 size={28} className="animate-spin text-[#93714B]"/>:<Upload size={28} className="text-neutral-300"/>}
        <span className="text-xs text-neutral-600">{busy?'A carregar imagem…':'Clique para carregar ou arraste a imagem'}</span><span className="text-[10px] text-neutral-400">PNG, JPG, GIF ou WebP até 8 MB</span>
      </button>}
    <input ref={input} type="file" accept="image/png,image/jpeg,image/gif,image/webp,.webp" aria-label={`Ficheiro de ${label.toLowerCase()}`} disabled={disabled||busy} className="hidden" onChange={e=>{void choose(e.target.files?.[0]);e.target.value='';}}/>
    {value && busy && <p role="status" className="text-xs text-[#88776A]">A carregar imagem…</p>}
    {!disabled && <details className="text-xs text-[#88776A]"><summary className="cursor-pointer">Usar uma imagem existente</summary><input className="mt-2 w-full border border-neutral-200 bg-white p-2 text-sm text-[#302820]" aria-label={`Endereço da ${label.toLowerCase()}`} value={value} disabled={busy} onChange={e=>onChange(e.target.value)} placeholder="Endereço da imagem"/></details>}
    {error && <p role="alert" className="text-xs text-[#795A37]">{error}</p>}
  </div>;
}
