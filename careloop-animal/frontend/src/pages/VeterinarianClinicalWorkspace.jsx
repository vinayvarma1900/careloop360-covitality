import { useEffect, useState, useRef } from 'react'
import './VeterinarianClinicalWorkspace.css'

const types = ['CONSULTATION','DIAGNOSIS','TREATMENT','SURGERY','FOLLOW_UP']
const today = () => {
  const parts = new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date())
  return ['year','month','day'].map(k=>parts.find(p=>p.type===k).value).join('-')
}
const same = (a,b) => a != null && b != null && String(a) === String(b)
const eligible = a => {
  if (!a) return false
  const start = a.status === 'CONFIRMED' ? Date.parse(`${a.appointmentDate}T${a.appointmentTime}+05:30`) : a.status === 'COMPLETED' ? Date.parse(a.completedAt || '') : NaN
  return Number.isFinite(start) && Date.now() >= start && Date.now() < start + (a.status === 'CONFIRMED' ? 7 : 90)*86400000
}
const recordFields = [['recordType','Record type'],['recordDate','Record date'],['diagnosis','Diagnosis',10000],['symptoms','Symptoms',10000],['treatment','Treatment',10000],['notes','Notes',10000]]
const rxFields = [['medicineName','Medicine',200],['dosage','Dosage',200],['frequency','Frequency',200],['startDate','Start date'],['endDate','End date'],['instructions','Instructions',10000]]
const display = v => v == null || v === '' ? 'Not recorded' : typeof v === 'object' ? JSON.stringify(v) : String(v)
const ist = value => {
  if (!value) return 'Time unavailable'
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? String(value) : new Intl.DateTimeFormat('en-IN',{timeZone:'Asia/Kolkata',dateStyle:'medium',timeStyle:'medium'}).format(d)+' IST'
}
function Modal({title,children,onClose,busy}) {
  const ref = useRef(null)
  useEffect(()=>{const dialog=ref.current;dialog.showModal();return()=>dialog.close()},[])
  return <dialog ref={ref} className="clinical-dialog" aria-label={title} onCancel={e=>{e.preventDefault();if(!busy)onClose()}}>
    <header className="clinical-heading"><h3>{title}</h3><button type="button" className="clinical-secondary" disabled={busy} onClick={onClose}>Close</button></header>{children}
  </dialog>
}
function AuditComparison({entry,fields}) {
  const labels = Object.fromEntries([...fields,['recordId','Record ID'],['prescriptionId','Prescription ID'],['medicalRecordId','Medical record ID'],['animalId','Patient ID'],['vetId','Veterinarian ID'],['appointmentId','Appointment ID']].map(([k,v])=>[k,v]))
  const before=entry.previousData||{}, after=entry.newData||{}
  const keys=[...new Set([...Object.keys(before),...Object.keys(after)])]
  const changed=keys.filter(k=>JSON.stringify(before[k]??null)!==JSON.stringify(after[k]??null))
  return <details><summary>{entry.action==='CREATE'?'View initial values':`Compare previous and new values (${changed.length} changed)`}</summary>
    {entry.action==='UPDATE'&&!changed.length&&<p>No field values changed.</p>}
    {keys.map(k=><div className="clinical-comparison" key={k}><strong>{labels[k]||k}{entry.action==='UPDATE'&&changed.includes(k)?' · Changed':''}</strong><div className="clinical-compare-grid">{entry.action!=='CREATE'&&<div><small>Previous</small><p>{display(before[k])}</p></div>}<div><small>{entry.action==='CREATE'?'Initial value':'New value'}</small><p>{display(after[k])}</p></div></div></div>)}
  </details>
}
export default function VeterinarianClinicalWorkspace({api,token,navigate,appointments,patients,mode,refreshKey}) {
  const [animal,setAnimal]=useState('')
  const [recordId,setRecordId]=useState('')
  const [appointmentId,setAppointmentId]=useState('')
  const [history,setHistory]=useState(false)
  const [result,setResult]=useState(null)
  const [revision,setRevision]=useState(0)
  const [form,setForm]=useState(null)
  const [audit,setAudit]=useState(null)
  const [error,setError]=useState('')
  const [message,setMessage]=useState('')
  const [busy,setBusy]=useState(false)
  const lock=useRef(false), auditRequest=useRef(null)
  const recordsUrl=`${api}/veterinarians/me/medical-records`, rxUrl=`${api}/veterinarians/me/prescriptions`
  const isRx=mode==='prescriptions', fields=isRx?rxFields:recordFields
  const key=`${animal}:${refreshKey}:${revision}`
  const current=result?.key===key?result:null
  const records=current?.records||[]
  const record=records.find(r=>same(r.recordId,recordId))
  const visits=appointments.filter(a=>same(a.animalId,animal)&&eligible(a))
  const own=r=>!!r&&visits.some(a=>same(a.appointmentId,r.appointmentId)&&same(a.vetId,r.vetId))
  const request=async(url,options={})=>{
    const res=await fetch(url,{...options,cache:'no-store',headers:{Authorization:`Bearer ${token}`,...(options.body?{'Content-Type':'application/json'}:{})}})
    if(res.status===401){localStorage.removeItem('token');localStorage.removeItem('user');navigate('/login',{replace:true});throw new Error('Session expired.')}
    if(!res.ok)throw new Error(res.status===403?'Clinical access denied. Recheck appointment eligibility.':res.status===400?'Invalid clinical data. Check required fields and dates.':`Request failed (${res.status}).`)
    return res.json()
  }
  useEffect(()=>{
    if(!animal)return
    const controller=new AbortController()
    const load=async()=>{
      try{
        const urls=[`${recordsUrl}/animal/${animal}`,...(isRx?[`${rxUrl}/animal/${animal}`]:[])]
        const data=await Promise.all(urls.map(async url=>{
          const res=await fetch(url,{headers:{Authorization:`Bearer ${token}`},signal:controller.signal,cache:'no-store'})
          if(controller.signal.aborted)return []
          if(res.status===401){localStorage.removeItem('token');localStorage.removeItem('user');navigate('/login',{replace:true});throw new Error('Session expired.')}
          if(!res.ok)throw new Error(res.status===403?'Medical access denied.':'Unable to load clinical data.')
          const list=await res.json();if(!Array.isArray(list))throw new Error('Invalid clinical response.');return list
        }))
        if(!controller.signal.aborted)setResult({key,records:data[0],prescriptions:data[1]||[]})
      }catch(e){if(!controller.signal.aborted)setResult({key,error:e.message})}
    };load();return()=>controller.abort()
  },[animal,key,token,navigate,recordsUrl,rxUrl,isRx])
  useEffect(()=>()=>auditRequest.current?.abort(),[])
  const reset=()=>{auditRequest.current?.abort();setForm(null);setAudit(null);setError('');setMessage('')}
  const openForm=item=>{
    if(lock.current)return
    reset()
    const r=isRx?record:item
    const a=visits.find(v=>same(v.appointmentId,r?.appointmentId||appointmentId))
    if(isRx?(!own(r)||(item&&(!same(item.vetId,r.vetId)||!same(item.medicalRecordId,r.recordId)))):item?!own(item):!a)return
    const values=isRx?{medicineName:item?.medicineName||'',dosage:item?.dosage||'',frequency:item?.frequency||'',startDate:item?.startDate||today(),endDate:item?.endDate||'',instructions:item?.instructions||''}:{recordType:item?.recordType||'CONSULTATION',recordDate:item?.recordDate||today(),diagnosis:item?.diagnosis||'',symptoms:item?.symptoms||'',treatment:item?.treatment||'',notes:item?.notes||''}
    setForm({id:item?.[isRx?'prescriptionId':'recordId']||null,recordId:r?.recordId,appointmentId:a?.appointmentId,values:{...values,changeReason:''}})
  }
  const save=async e=>{
    e.preventDefault();if(lock.current||!form)return
    const v={...form.values}
    const target=records.find(r=>same(r.recordId,form.recordId))
    const visit=visits.find(a=>same(a.appointmentId,form.appointmentId))
    if(isRx?!own(target):!visit||(form.id&&!own(target))){setError('Clinical access is no longer available.');return}
    if(!isRx&&(!['diagnosis','symptoms','treatment','notes'].some(k=>v[k].trim())||!v.recordDate||v.recordDate>today()||v.recordDate<visit.appointmentDate)){setError('Enter clinical information and a valid record date.');return}
    if(isRx&&(!v.medicineName.trim()||!v.dosage.trim()||!v.frequency.trim()||!v.startDate||v.startDate<target.recordDate||(v.endDate&&v.endDate<v.startDate))){setError('Check medicine, dosage, frequency and treatment dates.');return}
    if(form.id&&!v.changeReason.trim()){setError('A correction reason is required.');return}
    if(isRx&&!v.endDate)v.endDate=null
    const url=(isRx?`${rxUrl}/record/${form.recordId}`:`${recordsUrl}/appointment/${form.appointmentId}`)+(form.id?`/${form.id}`:'')
    lock.current=true;setBusy(true);setError('');setMessage('')
    try{await request(url,{method:form.id?'PUT':'POST',body:JSON.stringify(v)});setForm(null);setAudit(null);setMessage('Saved successfully.');setRevision(n=>n+1)}catch(e){setError(e.message)}finally{lock.current=false;setBusy(false)}
  }
  const showAudit=async item=>{
    reset();const controller=new AbortController();auditRequest.current=controller
    const id=item[isRx?'prescriptionId':'recordId'];setAudit({id,loading:true})
    try{const data=await request(`${isRx?rxUrl:recordsUrl}/${id}/audit`,{signal:controller.signal});if(!Array.isArray(data))throw new Error('Invalid audit response.');if(!controller.signal.aborted)setAudit({id,data})}catch(e){if(!controller.signal.aborted)setAudit({id,error:e.message})}
  }
  const items=isRx?(current?.prescriptions||[]).filter(p=>same(p.medicalRecordId,recordId)):history?records:records.filter(r=>same(r.appointmentId,appointmentId))
  const selected=visits.find(a=>same(a.appointmentId,appointmentId))
  const title=form?`${form.id?'Edit':'Create'} ${isRx?'prescription':'clinical record'}${form.id?' #'+form.id:''}`:''
  return <section className="vet-panel clinical-workspace">
    <h2>{isRx?'Prescription management':'Clinical medical records'}</h2><p>Choose a patient. Only eligible visits and your own clinical records can be modified.</p>
    <fieldset disabled={busy}>
      <label>Patient<select value={animal} onChange={e=>{reset();setAnimal(e.target.value);setRecordId('');setAppointmentId('');setHistory(false);setRevision(n=>n+1)}}><option value="">Select patient</option>{patients.map(p=><option key={p.animalId} value={p.animalId}>{p.animalName} #{p.animalId}</option>)}</select></label>
      {animal&&(!current?<p role="status">Loading clinical data…</p>:current.error?<p role="alert">{current.error}</p>:<>
        {!isRx&&<div className="clinical-actions" aria-label="Medical record views"><button type="button" aria-pressed={!history} onClick={()=>{reset();setHistory(false)}}>Appointment records</button><button type="button" aria-pressed={history} onClick={()=>{reset();setHistory(true)}}>Complete patient history ({records.length})</button></div>}
        {(isRx||!history)&&<label>{isRx?'Medical record':'Eligible appointment'}<select value={isRx?recordId:appointmentId} onChange={e=>{reset();(isRx?setRecordId:setAppointmentId)(e.target.value)}}><option value="">Select {isRx?'record':'appointment'}</option>{isRx?records.map(r=><option key={r.recordId} value={r.recordId}>#{r.recordId} · {r.recordType} · {r.recordDate}</option>):visits.map(a=><option key={a.appointmentId} value={a.appointmentId}>#{a.appointmentId} · {a.appointmentDate} · {a.status}</option>)}</select></label>}
        {history&&!isRx?<p>Read-only patient history. Select an eligible appointment to edit its records.</p>:<button type="button" disabled={isRx?!own(record):!selected} onClick={()=>openForm(null)}>Create {isRx?'prescription':'record'}</button>}
        <h3>{isRx?record?`Prescriptions for record #${record.recordId}`:'Prescriptions':history?'Complete patient history':selected?`Records for appointment #${selected.appointmentId}`:'Appointment records'}</h3>
        {items.length===0&&<p>{isRx&&!record||!isRx&&!history&&!selected?'Select a record or appointment to continue.':'No records to display.'}</p>}
        {items.map(item=>{const r=isRx?record:item;const id=item[isRx?'prescriptionId':'recordId'];const editable=own(r)&&(!isRx||same(item.vetId,r.vetId));return <article key={id} className="clinical-item"><h3>{isRx?item.medicineName:item.recordType} #{id}</h3><p className="clinical-meta">{isRx?`Medical record #${item.medicalRecordId}`:item.appointmentId?`Appointment #${item.appointmentId}`:'Personal medical record'} · {item.vetId?`Veterinarian #${item.vetId}`:'No veterinarian assigned'}</p><dl>{fields.map(([k,label])=><div key={k}><dt>{label}</dt><dd>{display(item[k])}</dd></div>)}</dl>{editable?<div className="clinical-actions">{(!history||isRx)&&<button type="button" onClick={()=>openForm(item)}>Edit</button>}<button type="button" className="clinical-secondary" onClick={()=>showAudit(item)}>Audit history</button></div>:<small>Read only</small>}</article>})}
      </>)}
    </fieldset>
    {form&&current&&!current.error&&<Modal title={title} busy={busy} onClose={reset}><form onSubmit={save}><p className="clinical-meta">Patient #{animal} · {isRx?`Medical record #${form.recordId}`:`Appointment #${form.appointmentId}`}</p><fieldset disabled={busy}>{[...fields,...(form.id?[['changeReason','Correction reason',2000]]:[])].map(([k,label,max])=>{const required=['medicineName','dosage','frequency','startDate','recordDate','changeReason'].includes(k);const props={value:form.values[k],onChange:e=>setForm(old=>({...old,values:{...old.values,[k]:e.target.value}})),required,maxLength:max};return <label key={k}>{label}{required?' *':''}{k==='recordType'?<select {...props}>{types.map(t=><option key={t}>{t}</option>)}</select>:max>=2000?<textarea {...props} rows={3}/>:<input {...props} type={k.endsWith('Date')?'date':'text'} min={k==='recordDate'?visits.find(a=>same(a.appointmentId,form.appointmentId))?.appointmentDate:k==='startDate'?record?.recordDate:k==='endDate'?form.values.startDate:undefined} max={k==='recordDate'?today():undefined}/>}</label>})}<div className="clinical-actions"><button type="submit">{busy?'Saving…':'Save'}</button><button type="button" className="clinical-secondary" onClick={reset}>Cancel</button></div></fieldset>{error&&<p className="vet-error" role="alert">{error}</p>}{busy&&<p role="status">Saving…</p>}</form></Modal>}
    {audit&&current&&!current.error&&<Modal title={`Audit history · ${isRx?'Prescription':'Record'} #${audit.id}`} onClose={reset} busy={false}>{audit.loading?<p role="status">Loading audit history…</p>:audit.error?<p role="alert">{audit.error}</p>:audit.data.length===0?<p>No audit entries.</p>:audit.data.map(a=><article className="clinical-item" key={a.auditId}><h4>{a.action} · {ist(a.changedAt)}</h4><p>Author #{a.changedBy} · {a.changeReason||'Initial creation'}</p><AuditComparison entry={a} fields={fields}/></article>)}</Modal>}
    {!form&&error&&<p className="vet-error" role="alert">{error}</p>}{message&&<p role="status">{message}</p>}
  </section>
}
