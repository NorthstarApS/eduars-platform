
import { toJSONAsync } from "seroval";
const BASE = "http://127.0.0.1:4888";
const FN = { poll: "145c828b6102fc6e5cd1e9c95622db7efa122842cb2b7bb1d7c784a32e36de26", patch: "2a9e3fecc68b5695cab4272c0390cf5ce194b938cbf79448781ee839cc8cd2c4" };
function decode(n){ if(n==null||typeof n!=="object") return n; switch(n.t){case 0: case 1: return n.s; case 2: return n.s===2; case 9: return (n.a||[]).map(decode); case 10: case 11:{const o={};(n.p?.k||[]).forEach((k,i)=>o[k]=decode(n.p.v[i]));return o;} default: return n.s??null;} }
async function fn(id,data){ const p=await toJSONAsync({data}); const r=await fetch(BASE+"/_serverFn/"+id,{method:"POST",headers:{origin:BASE,"content-type":"application/json","x-tsr-serverFn":"true"},body:JSON.stringify(p)}); return decode(await r.json()).result; }
async function open(){ const r=await fetch(BASE+"/api/live/open",{method:"POST",headers:{origin:BASE,"content-type":"application/json","x-forwarded-for":"10.88.0.1"},body:JSON.stringify({kind:"poll",payload:{marker:"probe"}})}); return r.json(); }
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
async function scenario(withJoins){
  const a=await open(); const b=await open();
  let stop=false; let joins=0;
  const joiner=(async()=>{ let i=0; while(!stop && withJoins){ await fetch(BASE+"/api/live/join",{method:"POST",headers:{origin:BASE,"content-type":"application/json","x-forwarded-for":"10.88.1."+(i%200)},body:JSON.stringify({code:b.code,name:"Probe-"+i})}); joins++; i++; await sleep(200);} })();
  await sleep(1500);
  const out=[];
  for (let seq=1; seq<=3; seq++){
    const t0=Date.now();
    await fn(FN.patch,{code:a.code,teacherToken:a.teacherToken,payload:{marker:"probe",seq}});
    const tPatch=Date.now()-t0;
    let seen=null;
    while(Date.now()-t0<20000){ const p=await fn(FN.poll,{code:a.code}); if(p?.room?.payload?.seq===seq){seen=Date.now()-t0;break;} await sleep(100);} 
    out.push({seq,patchMs:tPatch,visibleAfterMs:seen});
    await sleep(1000);
  }
  stop=true; await joiner;
  return {withJoinsInOtherRoom:withJoins, joinsDuringTest:joins, out};
}
console.log(JSON.stringify(await scenario(false)));
console.log(JSON.stringify(await scenario(true)));
