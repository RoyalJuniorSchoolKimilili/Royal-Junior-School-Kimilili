"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { CSSProperties } from "react";
import { useRouter } from "next/navigation";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

type Learner = { id:string; full_name:string; guardian_name:string|null; guardian_phone:string|null; class_id:string|null };
type ClassRow = { id:string; name:string; level_order:number|null };
type SmsLog = { id:string; recipient_count:number; message_text:string; status:string; provider_message_id:string|null; created_at:string; error_message:string|null };

export default function BulkSmsPage() {
  const router = useRouter();
  const supabase = useMemo(() => createSupabaseBrowserClient(), []);
  const [loading,setLoading] = useState(true);
  const [learners,setLearners] = useState<Learner[]>([]);
  const [classes,setClasses] = useState<ClassRow[]>([]);
  const [grade,setGrade] = useState("all");
  const [selected,setSelected] = useState<string[]>([]);
  const [message,setMessage] = useState("");
  const [balance,setBalance] = useState<number|null>(null);
  const [sandbox,setSandbox] = useState(true);
  const [logs,setLogs] = useState<SmsLog[]>([]);
  const [busy,setBusy] = useState(false);
  const [notice,setNotice] = useState("");
  const [error,setError] = useState("");

  const classMap = useMemo(()=>Object.fromEntries(classes.map(c=>[c.id,c.name])),[classes]);
  const filtered = useMemo(()=>learners.filter(l=>grade==="all"||l.class_id===grade),[learners,grade]);
  const recipients = useMemo(()=>Array.from(new Set(filtered.filter(l=>selected.includes(l.id)&&l.guardian_phone).map(l=>l.guardian_phone as string))),[filtered,selected]);
  const parts = useMemo(()=>message.length<=160?1:Math.ceil(message.length/153),[message]);

  const load = useCallback(async()=>{
    setLoading(true); setError("");
    const {data:sessionData} = await supabase.auth.getSession();
    if(!sessionData.session){router.replace("/portal");return;}
    const [{data:l,error:le},{data:c,error:ce}] = await Promise.all([
      supabase.from("learners").select("id,full_name,guardian_name,guardian_phone,class_id").order("full_name").limit(1000),
      supabase.from("classes").select("id,name,level_order").eq("active",true).order("level_order")
    ]);
    if(le||ce){setError(le?.message||ce?.message||"Could not load school contacts.");setLoading(false);return;}
    setLearners((l||[]) as Learner[]); setClasses((c||[]) as ClassRow[]);
    const {data:logData,error:logError} = await (supabase as any).from("bulk_sms_logs").select("id,recipient_count,message_text,status,provider_message_id,created_at,error_message").order("created_at",{ascending:false}).limit(20);
    if(!logError)setLogs((logData||[]) as SmsLog[]);
    setLoading(false);
  },[router,supabase]);

  const runAction = async(action:string, extra:Record<string,unknown>={})=>{
    const {data,error:invokeError} = await supabase.functions.invoke("macrasms-bulk-sms",{body:{action,...extra}});
    if(invokeError) throw new Error(invokeError.message);
    if(data?.error||data?.success===false) throw new Error(data?.error||"MacraSMS rejected the request.");
    return data;
  };

  useEffect(()=>{void load();},[load]);

  const checkBalance = async()=>{
    setBusy(true);setError("");setNotice("");
    try{const result=await runAction("balance");setBalance(Number(result.balance??0));setSandbox(Boolean(result.sandbox_mode));setNotice("MacraSMS connection is responding.");}
    catch(e){setError(e instanceof Error?e.message:"Could not check SMS balance.");}
    finally{setBusy(false);}
  };

  const send = async()=>{
    if(!message.trim()||!recipients.length)return;
    const mode=sandbox?"SANDBOX TEST":"LIVE SMS";
    if(!window.confirm("Confirm "+mode+": send this message to "+recipients.length+" parent/guardian numbers?"))return;
    setBusy(true);setError("");setNotice("");
    try{
      const result=await runAction("send",{recipients,message_text:message.trim()});
      setNotice((result.sandbox_mode?"Sandbox test completed":"SMS request accepted")+" · "+(result.total_recipients??recipients.length)+" recipients · "+(result.credits_deducted??"—")+" credits.");
      setMessage("");
      const {data:logData}=await (supabase as any).from("bulk_sms_logs").select("id,recipient_count,message_text,status,provider_message_id,created_at,error_message").order("created_at",{ascending:false}).limit(20);
      if(logData)setLogs(logData as SmsLog[]);
      await checkBalance();
    }catch(e){setError(e instanceof Error?e.message:"Sending failed.");}
    finally{setBusy(false);}
  };

  const toggle=(id:string)=>setSelected(old=>old.includes(id)?old.filter(x=>x!==id):[...old,id]);
  const toggleAll=()=>setSelected(old=>{
    const ids=filtered.filter(l=>l.guardian_phone).map(l=>l.id);
    return ids.every(id=>old.includes(id))?old.filter(id=>!ids.includes(id)):[...new Set([...old,...ids])];
  });

  return <main style={{maxWidth:1050,margin:"0 auto",padding:"24px 16px",color:"#172033"}}>
    <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:12,flexWrap:"wrap"}}>
      <div><p style={{margin:0,color:"#53647d",fontSize:13}}>ROYAL JUNIOR SCHOOL · ADMINISTRATION</p><h1 style={{margin:"6px 0",fontSize:28}}>Bulk SMS Centre</h1><p style={{margin:0,color:"#64748b"}}>Send school notices and reminders to parents and guardians.</p></div>
      <button onClick={()=>router.push("/portal/dashboard")} style={buttonStyle}>Back to Admin Dashboard</button>
    </div>
    <section style={panelStyle}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:10,flexWrap:"wrap"}}>
        <div><h2 style={h2Style}>MacraSMS connection</h2><p style={mutedStyle}>The first connection uses the free developer sandbox. No real messages or credits are used.</p></div>
        <button disabled={busy} onClick={checkBalance} style={buttonStyle}>{busy?"Please wait…":"Test connection & balance"}</button>
      </div>
      <p style={{marginBottom:0,fontSize:14}}>Mode: <strong>{sandbox?"Sandbox (test only)":"Live"}</strong>{balance!==null?" · Test balance: "+balance+" credits":""}</p>
    </section>
    <section style={panelStyle}>
      <h2 style={h2Style}>1. Choose parents / guardians</h2>
      <label style={labelStyle}>Filter by grade or class
        <select value={grade} onChange={e=>{setGrade(e.target.value);setSelected([]);}} style={inputStyle}>
          <option value="all">All grades</option>{classes.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </label>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",margin:"12px 0",gap:8,flexWrap:"wrap"}}>
        <span style={mutedStyle}>{filtered.filter(l=>l.guardian_phone).length} contacts with phone numbers in this group</span>
        <button onClick={toggleAll} style={buttonStyle}>Select / clear all in group</button>
      </div>
      <div style={{maxHeight:300,overflowY:"auto",border:"1px solid #e2e8f0",borderRadius:10}}>
        {loading?<p style={{padding:16}}>Loading learner contacts…</p>:filtered.map(l=><label key={l.id} style={{display:"flex",gap:10,alignItems:"center",padding:"10px 12px",borderBottom:"1px solid #edf1f5",opacity:l.guardian_phone?1:.5}}>
          <input type="checkbox" disabled={!l.guardian_phone} checked={selected.includes(l.id)} onChange={()=>toggle(l.id)}/>
          <span style={{flex:1}}><strong>{l.full_name}</strong><br/><small style={{color:"#64748b"}}>{classMap[l.class_id||""]||"Unassigned"} · {l.guardian_name||"Guardian"} · {l.guardian_phone||"No phone number"}</small></span>
        </label>)}
        {!loading&&!filtered.length?<p style={{padding:16}}>No learners found for this class.</p>:null}
      </div>
      <p style={mutedStyle}>Selected learners: {selected.length} · Valid recipient numbers: {recipients.length}</p>
    </section>
    <section style={panelStyle}>
      <h2 style={h2Style}>2. Compose message</h2>
      <textarea value={message} onChange={e=>setMessage(e.target.value)} rows={5} maxLength={2000} placeholder="Dear Parent/Guardian, ..." style={{...inputStyle,resize:"vertical"}}/>
      <p style={mutedStyle}>{message.length} characters · approximately {parts} SMS part(s) per recipient · {recipients.length*parts} total message credits in live mode (estimate).</p>
      <button disabled={busy||!message.trim()||!recipients.length} onClick={send} style={{...buttonStyle,background:"#173b70",color:"white",opacity:(busy||!message.trim()||!recipients.length)?0.5:1}}>{busy?"Processing…":"Send sandbox test"}</button>
      <p style={{...mutedStyle,marginTop:10}}>Live sending stays disabled until the approved sender ID and live API key are configured in Supabase.</p>
    </section>
    {notice?<p role="status" style={{padding:12,borderRadius:8,background:"#ecfdf5",color:"#166534"}}>{notice}</p>:null}
    {error?<p role="alert" style={{padding:12,borderRadius:8,background:"#fff1f2",color:"#9f1239"}}>{error}</p>:null}
    <section style={panelStyle}>
      <h2 style={h2Style}>Recent SMS activity</h2>
      {logs.length?logs.map(log=><div key={log.id} style={{padding:"10px 0",borderBottom:"1px solid #edf1f5"}}>
        <div style={{display:"flex",justifyContent:"space-between",gap:8,flexWrap:"wrap"}}><strong>{log.recipient_count} recipient(s) · {log.status}</strong><small style={{color:"#64748b"}}>{new Date(log.created_at).toLocaleString()}</small></div>
        <div style={{fontSize:14,marginTop:4}}>{log.message_text}</div>{log.error_message?<small style={{color:"#b91c1c"}}>{log.error_message}</small>:null}
      </div>):<p style={mutedStyle}>No SMS activity recorded yet.</p>}
    </section>
  </main>;
}

const panelStyle:CSSProperties={background:"white",border:"1px solid #e2e8f0",borderRadius:14,padding:18,marginTop:18,boxShadow:"0 1px 3px rgba(15,23,42,.04)"};
const h2Style:CSSProperties={fontSize:18,margin:"0 0 10px"};
const mutedStyle:CSSProperties={fontSize:13,color:"#64748b"};
const labelStyle:CSSProperties={display:"block",fontSize:14,fontWeight:600};
const inputStyle:CSSProperties={display:"block",width:"100%",padding:11,border:"1px solid #cbd5e1",borderRadius:8,marginTop:7,font:"inherit",background:"white"};
const buttonStyle:CSSProperties={padding:"10px 14px",border:"1px solid #cbd5e1",borderRadius:8,background:"white",fontWeight:600,cursor:"pointer"};
