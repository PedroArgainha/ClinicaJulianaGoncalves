import {createContext,useContext,useState,type ReactNode} from 'react';

type HeaderSlot={target:HTMLDivElement|null;setTarget:(target:HTMLDivElement|null)=>void};
const HeaderContext=createContext<HeaderSlot|null>(null);
export function BackofficeHeaderProvider({children}:{children:ReactNode}){
  const [target,setTarget]=useState<HTMLDivElement|null>(null);
  return <HeaderContext.Provider value={{target,setTarget}}>{children}</HeaderContext.Provider>;
}
export function useBackofficeHeader(){
  const value=useContext(HeaderContext);
  if(!value)throw new Error('BackofficeHeaderProvider em falta.');
  return value;
}
