import { useEffect, useRef, useState } from "react";
import "./HealthAssistant.css";

export default function HealthAssistant({ token, apiUrl, onExpired }) {
  const [consent, setConsent] = useState(false);
  const [memory, setMemory] = useState(false);
  const [draft, setDraft] = useState("");
  const [messages, setMessages] = useState([]);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const request = useRef(null);
  useEffect(() => () => { request.current?.abort(); request.current = null; }, []);
  function clear() { setMessages([]); setResult(null); setError(""); }
  async function send(text, reflect = false) {
    const message = text.trim();
    if (!message || request.current) return;
    if (message.toLowerCase().startsWith("remember that ") && (!consent || !memory || message.includes("?"))) {
      setError("Enable cloud consent and memory, and use a statement to retain a preference."); return;
    }
    const controller = new AbortController();
    request.current = controller;
    setBusy(true); setError(""); setDraft(""); setResult(null);
    setMessages(old => [...old, {role:"You", text:message}]);
    try {
      const response = await fetch(`${apiUrl}/patients/me/health-chat`, {
        method:"POST", signal:controller.signal,
        headers:{Authorization:`Bearer ${token}`, "Content-Type":"application/json"},
        body:JSON.stringify({message, external_consent:consent, memory_enabled:consent && memory, reflect})
      });
      if (controller.signal.aborted) return;
      if (response.status === 401) { onExpired(); return; }
      if (!response.ok) throw new Error(`Request failed (${response.status}).`);
      const data = await response.json();
      if (controller.signal.aborted) return;
      if (typeof data.reply !== "string") throw new Error("Invalid assistant response.");
      setResult(data);
      setMessages(old => [...old, {role:"Assistant", text:data.reply}]);
    } catch (e) { if (!controller.signal.aborted) setError(e.message || "Request failed."); }
    finally { if (request.current === controller) { request.current = null; setBusy(false); } }
  }
  return <section className="cl-health-ai">
    <header><small>CARELOOP 360 / HUMAN HEALTH</small><h2>AI Health Assistant</h2><p>Memory-powered general health education with Groq and Hindsight.</p></header>
    <div className="cl-health-notice">Hackathon demo: use fictional information only. No diagnosis, prescriptions or actual reminder scheduling. Cloud consent sends your message to external AI services.</div>
    <div className="cl-health-controls">
      <label><input type="checkbox" checked={consent} disabled={busy} onChange={e=>{setConsent(e.target.checked);setMemory(false);clear();}}/> Allow external AI</label>
      <label><input type="checkbox" checked={memory} disabled={!consent || busy} onChange={e=>{setMemory(e.target.checked);clear();}}/> Enable persistent memory</label>
      <button type="button" disabled={busy} onClick={clear}>New chat</button>
    </div>
    <small>New chat and disabling memory do not delete previously stored cloud memories.</small>
    <div className="cl-health-actions">
      <button type="button" disabled={busy || !memory || !consent} onClick={()=>send("Remember that my fictional demo profile prefers reminders at 8 PM and its reference code is HUMAN-482619.")}>Retain demo preference</button>
      <button type="button" disabled={busy || !memory || !consent} onClick={()=>send("What is my fictional demo reminder time and reference code?")}>Recall</button>
      <button type="button" disabled={busy || !memory || !consent} onClick={()=>send("Summarize my fictional demo profile preferences.",true)}>Reflect</button>
    </div>
    <div className="cl-health-grid"><div>
      <div className="cl-health-chat" aria-live="polite">{messages.length===0 && <p>Ask a general health question or try a fictional memory demonstration.</p>}{messages.map((m,i)=><article key={i} className={m.role==="You"?"cl-health-user":""}><strong>{m.role}</strong><p>{m.text}</p></article>)}{busy && <p>Processing request...</p>}</div>
      {error && <p role="alert">{error}</p>}
      <form onSubmit={e=>{e.preventDefault();send(draft);}}><textarea aria-label="Health question" value={draft} maxLength={2000} disabled={busy} onChange={e=>setDraft(e.target.value)} placeholder="Enter a fictional health question..."/><button type="submit" disabled={busy || !draft.trim()}>Send</button></form>
    </div><aside className="cl-health-memory"><h3>Memory activity</h3><p>Mode: {result?.mode || (consent?"Cloud ready":"Offline")}</p><p>Status: {result?.memory_status || "Not used"}</p><p>Retained: {result?.retained?"Yes":"No"}</p><h4>Recalled memories ({result?.memories?.length || 0})</h4>{result?.memories?.map((m,i)=><p key={i}>{m}</p>)}{result?.reflection && <><h4>Reflection</h4><p>{result.reflection}</p></>}</aside></div>
  </section>;
}
