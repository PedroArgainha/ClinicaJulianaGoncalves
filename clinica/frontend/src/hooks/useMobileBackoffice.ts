import { useEffect, useState } from 'react';

export const mobileBackofficePaths: readonly string[] = ['/painel', '/painel/agenda', '/painel/reservas'];

/** O mesmo limite de largura usado pelo menu recolhível do backoffice. */
export function useMobileBackoffice() {
  const [mobile,setMobile]=useState(()=>window.matchMedia('(max-width: 1023px)').matches);
  useEffect(()=>{
    const media=window.matchMedia('(max-width: 1023px)');
    const update=()=>setMobile(media.matches);
    media.addEventListener('change',update);
    return()=>media.removeEventListener('change',update);
  },[]);
  return mobile;
}
