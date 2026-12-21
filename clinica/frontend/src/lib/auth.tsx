import {createContext,useCallback,useContext,useEffect,useMemo,useState,type ReactNode} from 'react';
import {currentAccount,logout,type Account,type LoginResult} from '@/lib/api';
type AuthValue={session:LoginResult|null;loading:boolean;signIn:(account:Account)=>void;signOut:(keepTrustedDevice:boolean)=>void;endExpiredSession:()=>void};
const AuthContext=createContext<AuthValue|null>(null);
export function AuthProvider({children}:{children:ReactNode}){
 const [session,setSession]=useState<LoginResult|null>(null),[loading,setLoading]=useState(true);
 const signIn=useCallback((account:Account)=>setSession({...account,token:''}),[]);
 const signOut=useCallback((keepTrustedDevice:boolean)=>{void logout(keepTrustedDevice).then(()=>setSession(null),()=>setSession(null));},[]);
 const endExpiredSession=useCallback(()=>signOut(true),[signOut]);
 useEffect(()=>{let active=true;try{localStorage.removeItem('clinica.session');}catch{/* Não guardar credenciais no browser. */}currentAccount().then(account=>{if(active)signIn(account);}).catch(()=>{if(active)setSession(null);}).finally(()=>{if(active)setLoading(false);});return()=>{active=false;};},[signIn]);
 const value=useMemo(()=>({session,loading,signIn,signOut,endExpiredSession}),[session,loading,signIn,signOut,endExpiredSession]);
 return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
export function useAuth(){const value=useContext(AuthContext);if(!value)throw new Error('AuthProvider em falta.');return value;}
