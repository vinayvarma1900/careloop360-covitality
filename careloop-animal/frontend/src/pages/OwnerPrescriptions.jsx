import { API } from '../config/api'
import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import './OwnerPrescriptions.css'

const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date()).filter(p => ['year','month','day'].includes(p.type)).reduce((a,p) => ({...a,[p.type]:p.value}), {})
function status(rx) {
  const {year,month,day} = today()
  const date = `${year}-${month}-${day}`
  if (!rx.startDate) return 'Unknown'
  if (rx.startDate > date) return 'Upcoming'
  if (rx.endDate && rx.endDate < date) return 'Ended'
  return 'Ongoing'
}
const formatDate = value => value ? new Date(`${value}T00:00:00Z`).toLocaleDateString('en-IN', {timeZone:'UTC',day:'numeric',month:'short',year:'numeric'}) : 'Not specified'
async function get(path, token, signal) {
  const response = await fetch(`${API}${path}`, {headers:{Authorization:`Bearer ${token}`},signal,cache:'no-store'})
  if (response.status === 401) {
    if (!signal.aborted) { localStorage.removeItem('token'); localStorage.removeItem('user'); window.location.replace('/login') }
    throw new Error('Session expired.')
  }
  if (!response.ok) throw new Error(response.status === 403 ? 'Access denied.' : 'Unable to load information. Please retry.')
  const data = await response.json()
  if (!Array.isArray(data)) throw new Error('Unexpected server response.')
  return data
}
export default function OwnerPrescriptions() {
  const token = localStorage.getItem('token')
  const [params,setParams] = useSearchParams()
  const animalId = params.get('animalId') || ''
  const recordId = params.get('recordId') || ''
  const [animals,setAnimals] = useState({loading:true,data:[],error:''})
  const [result,setResult] = useState({key:'',data:[],error:''})
  const [retry,setRetry] = useState(0)
  const [filter,setFilter] = useState('All')
  useEffect(() => {
    if (!token) { window.location.replace('/login'); return }
    const controller = new AbortController()
    get('/animals',token,controller.signal).then(data => {if (!controller.signal.aborted) setAnimals({loading:false,data,error:''})}).catch(e => {if (!controller.signal.aborted) setAnimals({loading:false,data:[],error:e.message})})
    return () => controller.abort()
  },[token,retry])
  const selected = animals.data.find(a => String(a.animalId) === animalId)
  const activeId = selected ? animalId : !animalId ? String(animals.data[0]?.animalId || '') : ''
  const key = `${activeId}:${recordId}:${retry}`
  useEffect(() => {
    if (!token || !activeId) return
    const controller = new AbortController()
    const load = async () => {
      if (recordId) {
        const records = await get(`/medical-records/animal/${encodeURIComponent(activeId)}`,token,controller.signal)
        if (!records.some(r => String(r.recordId) === recordId)) throw new Error('Medical record is not associated with this animal.')
      }
      const path = recordId ? `/record/${encodeURIComponent(recordId)}` : `/animal/${encodeURIComponent(activeId)}`
      const data = await get(`/owners/me/prescriptions${path}`,token,controller.signal)
      if (data.some(r => String(r.animalId) !== activeId || (recordId && String(r.medicalRecordId) !== recordId))) throw new Error('Unexpected prescription association.')
      if (!controller.signal.aborted) setResult({key,data,error:''})
    }
    load().catch(e => {if (!controller.signal.aborted) setResult({key,data:[],error:e.message})})
    return () => controller.abort()
  },[token,activeId,recordId,key])
  const ready = result.key === key
  const data = ready ? result.data : []
  const error = animals.error || (animalId && !animals.loading && !selected ? 'Animal unavailable or access denied.' : '') || (ready ? result.error : '')
  const shown = data.filter(r => filter === 'All' || status(r) === filter)
  return <main className="owner-rx">
    <header><div><Link className="auth-logo" to="/dashboard">Animal<span>360</span></Link><p className="eyebrow">VETERINARIAN-ISSUED CARE</p><h1>My Prescriptions</h1><p>View treatment instructions for your companions.</p></div><Link to="/dashboard#health-passport">← Dashboard</Link></header>
    <section className="rx-panel"><label htmlFor="rx-animal">Select companion</label><select id="rx-animal" value={activeId} onChange={e => {setFilter('All');setParams({animalId:e.target.value})}}><option value="" disabled>Select animal</option>{animals.data.map(a => <option key={a.animalId} value={a.animalId}>{a.animalName} · {a.breed || 'Pet'}</option>)}</select>
    {recordId && <p>Medical record #{recordId} · <Link to={`/prescriptions?animalId=${activeId}`}>View all prescriptions</Link></p>}
    </section>
    {error ? <section className="rx-panel" role="alert">{error} <button onClick={() => setRetry(n=>n+1)}>Retry</button></section> : animals.loading || (activeId && !ready) ? <p role="status">Loading prescriptions…</p> : !activeId ? <p>No animal profiles available. <Link to="/animals">My Animals</Link></p> : <>
      <section className="rx-stats">{['All','Upcoming','Ongoing','Ended'].map(s => <button key={s} aria-pressed={filter===s} onClick={()=>setFilter(s)}><span>{s==='All'?'Total':s}</span><strong>{s==='All'?data.length:data.filter(r=>status(r)===s).length}</strong></button>)}</section>
      <p className="rx-note">Status is based on treatment dates only, not medication adherence. Follow your veterinarian’s instructions.</p>
      <section className="rx-grid">{shown.length===0 ? <p>No prescriptions in this view.</p> : shown.map(r => <article className="rx-panel" key={r.prescriptionId}><div className="rx-top"><span className="eyebrow">PRESCRIPTION #{r.prescriptionId}</span><span className={`rx-status rx-status-${status(r).toLowerCase()}`}>{status(r)}</span></div><h2>{r.medicineName}</h2><dl>{[['Dosage',r.dosage],['Frequency',r.frequency],['Start date',formatDate(r.startDate)],['End date',formatDate(r.endDate)],['Medical record',`#${r.medicalRecordId} · ${r.recordType || ''}`],['Record date',formatDate(r.recordDate)],['Veterinarian',`#${r.vetId}`]].map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value || 'Not specified'}</dd></div>)}</dl><div className="rx-treatment"><h3>Treatment instructions</h3><p className="rx-instructions">{r.instructions || 'No additional instructions.'}</p></div><Link className="rx-record-link" to={`/medical-records?animalId=${r.animalId}&recordId=${r.medicalRecordId}`}>View associated medical record →</Link><p className="rx-note">Veterinarian-issued · Read-only</p></article>)}</section>
    </>}
  </main>
}
