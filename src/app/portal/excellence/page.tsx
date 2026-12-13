"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

type Row = Record<string, any>;
type Tab = "competency" | "support" | "talent" | "lesson" | "year" | "library" | "inventory" | "transport" | "curriculum" | "timetable";
const tabs: {id:Tab;label:string;table:string;desc:string}[] = [
 {id:"competency",label:"Learner 360°",table:"learner_competency_records",desc:"Record observable competency progress with evidence and next steps."},
 {id:"support",label:"SNE & learner support",table:"learner_support_plans",desc:"Confidential support plans, accommodations and review dates."},
 {id:"talent",label:"Talents & interests",table:"learner_talent_profiles",desc:"Capture talents, interests, achievements and evidence."},
 {id:"lesson",label:"Lesson planning",table:"lesson_plans",desc:"Plan learning outcomes, experiences, resources and assessment."},
 {id:"year",label:"School Year Reports",table:"school_year_reports",desc:"Prepare and track end-of-year learner report narratives."},
 {id:"library",label:"Library",table:"school_library_items",desc:"Maintain the school library catalogue."},
 {id:"inventory",label:"Inventory",table:"school_inventory_items",desc:"Track school assets and consumable stock."},
 {id:"transport",label:"Transport",table:"school_transport_routes",desc:"Maintain school transport routes and vehicle contacts."},
 {id:"curriculum",label:"CBE curriculum library",table:"cbe_curriculum_units",desc:"Organise curriculum designs by grade, learning area, strand and specific learning outcomes."},
 {id:"timetable",label:"School timetable",table:"school_timetable_entries",desc:"Build the weekly class timetable with learning areas, teachers, periods and rooms."}
];

export default function ExcellenceCentrePage(){
 const router=useRouter(); const supabase=createSupabaseBrowserClient();
 const [profile,setProfile]=useState<Row|null>(null),[tab,setTab]=useState<Tab>("competency");
 const [learners,setLearners]=useState<Row[]>([]),[classes,setClasses]=useState<Row[]>([]),[subjects,setSubjects]=useState<Row[]>([]),[terms,setTerms]=useState<Row[]>([]),[teachers,setTeachers]=useState<Row[]>([]);
 const [rows,setRows]=useState<Row[]>([]),[busy,setBusy]=useState(false),[message,setMessage]=useState(""),[error,setError]=useState("");
 const [f,setF]=useState<Row>({achievement_level:"Emerging",observed_on:new Date().toISOString().slice(0,10),status:"active",academic_year:new Date().getFullYear(),day_of_week:"1",copies_total:1,copies_available:1,quantity:0,active:true});
 const set=(k:string,v:any)=>setF((old:Row)=>({...old,[k]:v}));
 const allowed=useMemo(()=>profile&&["admin","director","headteacher","teacher"].includes(profile.role),[profile]);
 async function load(){
  const {data:{session}}=await supabase.auth.getSession();
  if(!session){router.replace("/portal/");return;}
  const {data:p,error:pe}=await supabase.from("profiles").select("id,full_name,role,approval_status").eq("id",session.user.id).single();
  if(pe||!p||p.approval_status!=="approved"){router.replace("/portal/");return;}
  setProfile(p);
  const [lr,cl,su,te,staff]=await Promise.all([
   supabase.from("learners").select("id,full_name,admission_number,class_id").order("full_name"),
   supabase.from("classes").select("id,name,level_order").order("level_order"),
   supabase.from("subjects").select("id,name").eq("active",true).order("name"),
   supabase.from("academic_terms").select("id,name,academic_year").order("academic_year",{ascending:false}),
   supabase.from("profiles").select("id,full_name").eq("role","teacher").eq("approval_status","approved").order("full_name")
  ]);
  setLearners(lr.data??[]);setClasses(cl.data??[]);setSubjects(su.data??[]);setTerms(te.data??[]);setTeachers(staff.data??[]);
 }
 async function loadRows(next:Tab=tab){
  const spec=tabs.find(x=>x.id===next)!;
  const orderColumn=next==="inventory"?"updated_at":"created_at";
  const {data,error:e}=await (supabase as any).from(spec.table).select("*").order(orderColumn,{ascending:false}).limit(60);
  if(e){setError(e.message);setRows([]);}else{setRows(data??[]);setError("");}
 }
 useEffect(()=>{void load();},[]);
 useEffect(()=>{if(profile&&allowed)void loadRows(tab);},[profile,tab]);
 async function save(e:React.FormEvent){
  e.preventDefault(); if(!profile)return;setError("");setMessage("");
  if(tab==="timetable"&&f.starts_at&&f.ends_at&&f.ends_at<=f.starts_at){setError("The period end time must be later than its start time.");return;}
  if(tab==="library"&&(Number(f.copies_total)<0||Number(f.copies_available)<0||Number(f.copies_available)>Number(f.copies_total))){setError("Available copies must be between zero and the total number of copies.");return;}
  setBusy(true);
  const learnerId=f.learner_id||null;
  const base={...f};
  delete base.learner_id;delete base.class_id;delete base.subject_id;delete base.term_id;
  let payload:Row={};
  if(tab==="competency")payload={learner_id:learnerId,competency:f.competency,achievement_level:f.achievement_level,evidence_notes:f.evidence_notes||null,next_steps:f.next_steps||null,observed_on:f.observed_on,recorded_by:profile.id};
  if(tab==="support")payload={learner_id:learnerId,support_area:f.support_area,learner_strengths:f.learner_strengths||null,identified_barriers:f.identified_barriers||null,strategies:f.strategies,accommodations:f.accommodations||null,review_date:f.review_date||null,status:f.status,created_by:profile.id};
  if(tab==="talent")payload={learner_id:learnerId,talent_area:f.talent_area,interests:f.interests||null,achievements:f.achievements||null,evidence_url:f.evidence_url||null,recorded_by:profile.id};
  if(tab==="lesson")payload={class_id:f.class_id,subject_id:f.subject_id,term_id:f.term_id||null,teacher_id:profile.id,lesson_date:f.lesson_date||null,topic:f.topic,learning_outcomes:f.learning_outcomes||null,learning_experiences:f.learning_experiences||null,resources:f.resources||null,assessment_strategy:f.assessment_strategy||null,reflection:f.reflection||null};
  if(tab==="year")payload={learner_id:learnerId,academic_year:Number(f.academic_year),teacher_comment:f.teacher_comment||null,strengths:f.strengths||null,support_recommendations:f.support_recommendations||null,interests_and_talents:f.interests_and_talents||null,attendance_summary:f.attendance_summary||null,status:"draft",prepared_by:profile.id};
  if(tab==="library")payload={title:f.title,author:f.author||null,isbn:f.isbn||null,category:f.category||null,copies_total:Number(f.copies_total),copies_available:Number(f.copies_available)};
  if(tab==="inventory")payload={item_name:f.item_name,category:f.category||null,quantity:Number(f.quantity),unit:f.unit||"pcs",reorder_level:Number(f.reorder_level||0),location:f.location||null,notes:f.notes||null,updated_by:profile.id};
  if(tab==="transport")payload={route_name:f.route_name,vehicle_registration:f.vehicle_registration||null,driver_name:f.driver_name||null,driver_phone:f.driver_phone||null,pickup_points:f.pickup_points||null,active:true};
  if(tab==="curriculum")payload={grade_level:f.grade_level,learning_area:f.learning_area,strand:f.strand||null,sub_strand:f.sub_strand||null,specific_learning_outcomes:f.specific_learning_outcomes,source_url:f.source_url||null,created_by:profile.id};
  if(tab==="timetable")payload={class_id:f.class_id,subject_id:f.subject_id,teacher_id:f.teacher_id,day_of_week:Number(f.day_of_week),starts_at:f.starts_at,ends_at:f.ends_at,room:f.room||null};
  const {error:e2}=await (supabase as any).from(tabs.find(x=>x.id===tab)!.table).insert(payload);
  setBusy(false);
  if(e2){setError(e2.message);return;}
  setMessage("Saved successfully.");setF({achievement_level:"Emerging",observed_on:new Date().toISOString().slice(0,10),status:"active",academic_year:new Date().getFullYear(),day_of_week:"1",copies_total:1,copies_available:1,quantity:0,active:true});await loadRows(tab);
 }
 const input=(key:string,label:string,type="text",required=false)=><label>{label}<input type={type} required={required} value={f[key]??""} onChange={e=>set(key,e.target.value)}/></label>;
 const area=(key:string,label:string,required=false)=><label>{label}<textarea rows={3} required={required} value={f[key]??""} onChange={e=>set(key,e.target.value)}/></label>;
 const learnerSelect=<label>Grade / learner<select required value={f.learner_id??""} onChange={e=>set("learner_id",e.target.value)}><option value="">Choose learner</option>{classes.map(g=><optgroup key={g.id} label={g.name}>{learners.filter(x=>x.class_id===g.id).map(x=><option key={x.id} value={x.id}>{x.admission_number} — {x.full_name}</option>)}</optgroup>)}</select></label>;
 if(!profile)return <main className="auth-page"><section className="auth-card">Loading School Excellence Centre…</section></main>;
 if(!allowed)return <main className="auth-page"><section className="auth-card"><h1>Access restricted</h1><p>This workspace is for approved school leadership and teaching staff.</p><button className="auth-button" onClick={()=>router.replace("/portal/dashboard/")}>Return to dashboard</button></section></main>;
 const spec=tabs.find(x=>x.id===tab)!;
 return <main className="auth-page dashboard-page"><section className="auth-card dashboard-card dashboard-wide">
  <div className="dashboard-brand"><div><p className="eyebrow">ROYAL JUNIOR SCHOOL · KIMILILI</p><h1>School Excellence Centre</h1><p className="auth-status">CBE · Learner 360° · Teaching · School operations</p></div></div>
  <p><a className="auth-back" href="/portal/dashboard/">← Back to school management</a></p>
  <nav className="module-nav" aria-label="School excellence modules">{tabs.map(x=><button key={x.id} type="button" className={tab===x.id?"module-tab active":"module-tab"} onClick={()=>setTab(x.id)}>{x.label}</button>)}</nav>
  <section className="module-panel"><div className="module-panel-heading"><div><h3>{spec.label}</h3><p>{spec.desc}</p></div><button type="button" className="refresh-button" onClick={()=>loadRows(tab)}>Refresh</button></div>
  {message&&<p className="portal-success" role="status">{message}</p>}{error&&<p className="portal-error" role="alert">{error}</p>}
  <form className="portal-form" onSubmit={save}>
   {["competency","support","talent","year"].includes(tab)&&learnerSelect}
   {tab==="competency"&&<>{input("competency","Core competency", "text",true)}<label>Achievement level<select value={f.achievement_level} onChange={e=>set("achievement_level",e.target.value)}>{["Emerging","Approaching","Meeting","Exceeding"].map(x=><option key={x}>{x}</option>)}</select></label>{input("observed_on","Observation date","date",true)}{area("evidence_notes","Evidence / teacher observation")}{area("next_steps","Next learning steps / support")}</>}
   {tab==="support"&&<>{input("support_area","Area requiring support", "text",true)}{area("learner_strengths","Learner strengths")}{area("identified_barriers","Barriers observed")}{area("strategies","Support strategies",true)}{area("accommodations","Learning accommodations / assessment adjustments")}{input("review_date","Review date","date")}<label>Plan status<select value={f.status} onChange={e=>set("status",e.target.value)}><option value="active">Active</option><option value="monitoring">Monitoring</option><option value="closed">Closed</option></select></label></>}
   {tab==="talent"&&<>{input("talent_area","Talent area", "text",true)}{area("interests","Learner interests")}{area("achievements","Achievements / participation")}{input("evidence_url","Evidence link (optional)","url")}</>}
   {tab==="lesson"&&<><label>Class / grade<select required value={f.class_id??""} onChange={e=>set("class_id",e.target.value)}><option value="">Choose class</option>{classes.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label><label>Learning area<select required value={f.subject_id??""} onChange={e=>set("subject_id",e.target.value)}><option value="">Choose learning area</option>{subjects.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label><label>Academic term<select value={f.term_id??""} onChange={e=>set("term_id",e.target.value)}><option value="">Choose term</option>{terms.map(x=><option key={x.id} value={x.id}>{x.name} {x.academic_year}</option>)}</select></label>{input("lesson_date","Lesson date","date")}{input("topic","Lesson topic", "text",true)}{area("learning_outcomes","Specific learning outcomes")}{area("learning_experiences","Learning experiences / activities")}{area("resources","Learning resources")}{area("assessment_strategy","Assessment strategy / rubric")}{area("reflection","Teacher reflection")}</>}
   {tab==="year"&&<>{input("academic_year","Academic year","number",true)}{area("teacher_comment","Class teacher comment")}{area("strengths","Learner strengths and achievements")}{area("support_recommendations","Areas for support and recommendations")}{area("interests_and_talents","Interests, talents and participation")}{area("attendance_summary","Attendance summary")}</>}
   {tab==="library"&&<>{input("title","Book / resource title","text",true)}{input("author","Author")}{input("isbn","ISBN")}{input("category","Category / learning area")}{input("copies_total","Total copies","number",true)}{input("copies_available","Available copies","number",true)}</>}
   {tab==="inventory"&&<>{input("item_name","Item name","text",true)}{input("category","Category")}{input("quantity","Quantity","number",true)}{input("unit","Unit (pcs, boxes, litres)")}{input("reorder_level","Reorder alert level","number")}{input("location","Storage / location")}{area("notes","Notes")}</>}
   {tab==="transport"&&<>{input("route_name","Route name","text",true)}{input("vehicle_registration","Vehicle registration")}{input("driver_name","Driver name")}{input("driver_phone","Driver phone","tel")}{area("pickup_points","Pickup points / route description")}</>}
   {tab==="curriculum"&&<><label>Grade<select required value={f.grade_level??""} onChange={e=>set("grade_level",e.target.value)}><option value="">Choose grade</option>{classes.map(x=><option key={x.id} value={x.name}>{x.name}</option>)}</select></label><label>Learning area<select required value={f.learning_area??""} onChange={e=>set("learning_area",e.target.value)}><option value="">Choose learning area</option>{subjects.map(x=><option key={x.id} value={x.name}>{x.name}</option>)}</select></label>{input("strand","Strand")}{input("sub_strand","Sub-strand")}{area("specific_learning_outcomes","Specific learning outcomes",true)}{input("source_url","KICD curriculum design link (optional)","url")}</>}
   {tab==="timetable"&&<><label>Class / grade<select required value={f.class_id??""} onChange={e=>set("class_id",e.target.value)}><option value="">Choose class</option>{classes.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label><label>Learning area<select required value={f.subject_id??""} onChange={e=>set("subject_id",e.target.value)}><option value="">Choose learning area</option>{subjects.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label><label>Teacher<select required value={f.teacher_id??""} onChange={e=>set("teacher_id",e.target.value)}><option value="">Choose approved teacher</option>{teachers.map(x=><option key={x.id} value={x.id}>{x.full_name}</option>)}</select></label><label>Day<select required value={f.day_of_week??"1"} onChange={e=>set("day_of_week",e.target.value)}>{["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"].map((x,i)=><option key={x} value={i+1}>{x}</option>)}</select></label>{input("starts_at","Starts at","time",true)}{input("ends_at","Ends at","time",true)}{input("room","Room / venue")}</>}
   {(!["curriculum","timetable"].includes(tab)||["admin","headteacher"].includes(profile.role))&&<button className="auth-button" disabled={busy}>{busy?"Saving…":"Save "+spec.label+" record"}</button>}
   {["curriculum","timetable"].includes(tab)&&!["admin","headteacher"].includes(profile.role)&&<p className="module-empty">View access only. An administrator or headteacher manages this section.</p>}
  </form>
  <h4>Recent records</h4>{rows.length===0?<p className="module-empty">No records to display yet.</p>:<div className="table-scroll"><table className="school-data-table"><thead><tr>{Object.keys(rows[0]).filter(k=>!["id","created_by","recorded_by","prepared_by","updated_by"].includes(k)).slice(0,7).map(k=><th key={k}>{k.replaceAll("_"," ")}</th>)}</tr></thead><tbody>{rows.map((r,i)=><tr key={r.id??i}>{Object.keys(rows[0]).filter(k=>!["id","created_by","recorded_by","prepared_by","updated_by"].includes(k)).slice(0,7).map(k=><td key={k}>{String(r[k]??"—")}</td>)}</tr>)}</tbody></table></div>}
  </section>
 </section></main>;
}
