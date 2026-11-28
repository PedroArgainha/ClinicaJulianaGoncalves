let pending:Promise<void>|null=null;
export function requestSecurityCheck(){
 if(!pending)pending=new Promise<void>((resolve,reject)=>window.dispatchEvent(new CustomEvent('clinica:security-check',{detail:{resolve,reject}}))).finally(()=>{pending=null;});
 return pending;
}
