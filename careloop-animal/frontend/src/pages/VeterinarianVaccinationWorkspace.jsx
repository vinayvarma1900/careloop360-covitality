
import { useEffect, useRef, useState } from 'react'
import './VeterinarianClinicalWorkspace.css'
import './VeterinarianVaccinationWorkspace.css'

const same = (a, b) =>
  a != null && b != null && String(a) === String(b)

const clinical = r =>
  r.appointmentId != null || r.administeredBy != null

const today = () =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(new Date())

const eligible = (a, now) => {
  const start =
    a.status === 'CONFIRMED'
      ? Date.parse(
          `${a.appointmentDate}T${a.appointmentTime}+05:30`
        )
      : a.status === 'COMPLETED'
        ? Date.parse(a.completedAt || '')
        : NaN

  return (
    Number.isFinite(start) &&
    +now >= start &&
    +now < start +
      (a.status === 'CONFIRMED' ? 7 : 90) * 86400000
  )
}

const display = v =>
  v == null || v === '' ? 'Not recorded' : String(v)

const fields = [
  ['vaccineName', 'Vaccine'],
  ['doseNumber', 'Dose'],
  ['administeredDate', 'Administered'],
  ['nextDueDate', 'Next due'],
  ['status', 'Status'],
  ['administeredBy', 'Veterinarian ID'],
  ['appointmentId', 'Appointment ID'],
  ['notes', 'Notes']
]

export default function VeterinarianVaccinationWorkspace({
  api,
  token,
  navigate,
  appointments,
  patients,
  now
}) {
  const [animal, setAnimal] = useState('')
  const [visitId, setVisitId] = useState('')
  const [revision, setRevision] = useState(0)

  const [result, setResult] = useState(null)
  const [form, setForm] = useState(null)
  const [audit, setAudit] = useState(null)

  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const lock = useRef(false)
  const auditRequest = useRef(null)

  const base = `${api}/veterinarians/me/vaccinations`
  const key = `${animal}:${revision}`

  const current = result?.key === key ? result : null
  const records = current?.records || []

  const visits = appointments.filter(
    a => same(a.animalId, animal) && eligible(a, now)
  )

  const visit = visits.find(
    a => same(a.appointmentId, visitId)
  )

  const own = r =>
    clinical(r) &&
    visits.some(
      a =>
        same(a.appointmentId, r.appointmentId) &&
        same(a.vetId, r.administeredBy)
    )

  useEffect(() => {
    if (!animal) return

    const controller = new AbortController()

    async function load() {
      try {
        const res = await fetch(`${base}/animal/${animal}`, {
          headers: {
            Authorization: `Bearer ${token}`
          },
          cache: 'no-store',
          signal: controller.signal
        })

        if (controller.signal.aborted) return

        if (res.status === 401) {
          localStorage.removeItem('token')
          localStorage.removeItem('user')
          navigate('/login', { replace: true })
          return
        }

        if (!res.ok) {
          throw new Error(
            `Vaccination history unavailable (HTTP ${res.status}).`
          )
        }

        const data = await res.json()

        if (!Array.isArray(data)) {
          throw new Error('Invalid vaccination response.')
        }

        if (!controller.signal.aborted) {
          setResult({ key, records: data })
        }
      } catch (e) {
        if (!controller.signal.aborted) {
          setResult({ key, error: e.message })
        }
      }
    }

    load()

    return () => controller.abort()
  }, [animal, base, key, token, navigate])

  useEffect(
    () => () => auditRequest.current?.abort(),
    []
  )

  async function request(url, options = {}) {
    const res = await fetch(url, {
      ...options,
      cache: 'no-store',
      headers: {
        Authorization: `Bearer ${token}`,
        ...(options.body
          ? { 'Content-Type': 'application/json' }
          : {})
      }
    })

    if (res.status === 401) {
      localStorage.removeItem('token')
      localStorage.removeItem('user')
      navigate('/login', { replace: true })
      throw new Error('Session expired.')
    }

    if (!res.ok) {
      throw new Error(
        res.status === 403
          ? 'Access denied.'
          : res.status === 409
            ? 'Appointment is no longer eligible.'
            : `Request failed (HTTP ${res.status}).`
      )
    }

    return res.json()
  }

  function reset() {
    auditRequest.current?.abort()
    setAudit(null)
    setForm(null)
    setError('')
    setMessage('')
  }

  function open(r) {
    if (lock.current || (r ? !own(r) : !visit)) return

    reset()

    setForm({
      id: r?.vaccinationId ?? null,
      appointmentId:
        r?.appointmentId ?? visit.appointmentId,
      values: {
        vaccineName: r?.vaccineName ?? '',
        doseNumber: r?.doseNumber ?? 1,
        administeredDate: r?.administeredDate ?? today(),
        nextDueDate: r?.nextDueDate ?? '',
        notes: r?.notes ?? '',
        changeReason: ''
      }
    })
  }

  async function save(e) {
    e.preventDefault()

    if (lock.current || !form) return

    const a = visits.find(
      v => same(v.appointmentId, form.appointmentId)
    )

    const v = form.values

    if (
      !a ||
      (
        form.id &&
        !records.some(
          r => same(r.vaccinationId, form.id) && own(r)
        )
      )
    ) {
      setError('Appointment access expired.')
      return
    }

    if (
      !v.vaccineName.trim() ||
      !Number.isInteger(Number(v.doseNumber)) ||
      Number(v.doseNumber) < 1 ||
      Number(v.doseNumber) > 2147483647 ||
      !v.administeredDate ||
      v.administeredDate < a.appointmentDate ||
      v.administeredDate > today() ||
      (
        v.nextDueDate &&
        v.nextDueDate < v.administeredDate
      ) ||
      (form.id && !v.changeReason.trim())
    ) {
      setError(
        'Check vaccine name, dose, dates and correction reason.'
      )
      return
    }

    lock.current = true
    setBusy(true)
    setError('')
    setMessage('')

    try {
      await request(
        `${base}/appointment/${form.appointmentId}${
          form.id ? `/${form.id}` : ''
        }`,
        {
          method: form.id ? 'PUT' : 'POST',
          body: JSON.stringify({
            ...v,
            vaccineName: v.vaccineName.trim(),
            doseNumber: Number(v.doseNumber),
            nextDueDate: v.nextDueDate || null,
            changeReason: v.changeReason.trim() || null
          })
        }
      )

      setForm(null)
      setMessage('Vaccination saved.')
      setRevision(n => n + 1)
    } catch (e) {
      setError(
        `${e.message} Refresh history before retrying if the save outcome is uncertain.`
      )
    } finally {
      lock.current = false
      setBusy(false)
    }
  }

  async function showAudit(r) {
    if (!own(r) || lock.current) return

    reset()

    const controller = new AbortController()
    auditRequest.current = controller

    setAudit({ id: r.vaccinationId })

    try {
      const data = await request(
        `${base}/${r.vaccinationId}/audit`,
        { signal: controller.signal }
      )

      if (!Array.isArray(data)) {
        throw new Error('Invalid audit response.')
      }

      if (!controller.signal.aborted) {
        setAudit({
          id: r.vaccinationId,
          data
        })
      }
    } catch (e) {
      if (!controller.signal.aborted) {
        setAudit({
          id: r.vaccinationId,
          error: e.message
        })
      }
    }
  }

  const update = (k, v) =>
    setForm(f => ({
      ...f,
      values: {
        ...f.values,
        [k]: v
      }
    }))

  return (
    <section className="vet-panel clinical-workspace vaccination-workspace">

      <h2>Clinical vaccinations</h2>

      <p>
        Record vaccinations for eligible appointments.
        Personal records are read-only.
      </p>

      <fieldset disabled={busy}>

        <label>
          Patient

          <select
            value={animal}
            onChange={e => {
              reset()
              setAnimal(e.target.value)
              setVisitId('')
              setRevision(n => n + 1)
            }}
          >
            <option value="">Select patient</option>

            {patients.map(p => (
              <option
                key={p.animalId}
                value={p.animalId}
              >
                {p.animalName} #{p.animalId}
              </option>
            ))}
          </select>
        </label>

        {animal && (
          <label>
            Eligible appointment

            <select
              value={visitId}
              onChange={e => {
                reset()
                setVisitId(e.target.value)
              }}
            >
              <option value="">Select appointment</option>

              {visits.map(a => (
                <option
                  key={a.appointmentId}
                  value={a.appointmentId}
                >
                  #{a.appointmentId} · {a.appointmentDate}
                  {' · '}{a.status}
                </option>
              ))}
            </select>
          </label>
        )}

        {animal && (
          <div className="clinical-actions">

            <button
              type="button"
              disabled={
                !visit ||
                !current ||
                !!current.error ||
                !!form
              }
              onClick={() => open(null)}
            >
              Record vaccination
            </button>

            <button
              type="button"
              className="clinical-secondary"
              onClick={() => {
                reset()
                setRevision(n => n + 1)
              }}
            >
              Refresh history
            </button>

          </div>
        )}

      </fieldset>

      {animal && !visits.length && (
        <p>No eligible appointments for clinical changes.</p>
      )}

      {error && (
        <p role="alert" className="vet-error">
          {error}
        </p>
      )}

      {message && (
        <p role="status">{message}</p>
      )}

      {form && (
        <form onSubmit={save}>

          <h3>
            {form.id
              ? 'Correct vaccination'
              : 'Record vaccination'}
            {' · Appointment #'}{form.appointmentId}
          </h3>

          <fieldset disabled={busy}>

            <label>
              Vaccine name
              <input
                required
                maxLength={150}
                value={form.values.vaccineName}
                onChange={e =>
                  update('vaccineName', e.target.value)
                }
              />
            </label>

            <label>
              Dose number
              <input
                required
                type="number"
                min="1"
                max="2147483647"
                step="1"
                value={form.values.doseNumber}
                onChange={e =>
                  update('doseNumber', e.target.value)
                }
              />
            </label>

            <label>
              Administered date
              <input
                required
                type="date"
                min={
                  visits.find(a =>
                    same(a.appointmentId, form.appointmentId)
                  )?.appointmentDate
                }
                max={today()}
                value={form.values.administeredDate}
                onChange={e =>
                  update('administeredDate', e.target.value)
                }
              />
            </label>

            <label>
              Next due date
              <input
                type="date"
                min={form.values.administeredDate}
                value={form.values.nextDueDate}
                onChange={e =>
                  update('nextDueDate', e.target.value)
                }
              />
            </label>

            <label>
              Notes
              <textarea
                maxLength={10000}
                value={form.values.notes}
                onChange={e =>
                  update('notes', e.target.value)
                }
              />
            </label>

            {form.id && (
              <label>
                Correction reason
                <textarea
                  required
                  maxLength={2000}
                  value={form.values.changeReason}
                  onChange={e =>
                    update('changeReason', e.target.value)
                  }
                />
              </label>
            )}

            <div className="clinical-actions">

              <button type="submit">
                {busy ? 'Saving…' : 'Save vaccination'}
              </button>

              <button
                type="button"
                className="clinical-secondary"
                onClick={reset}
              >
                Cancel
              </button>

            </div>

          </fieldset>
        </form>
      )}

      {animal && (
        !current ? (
          <p role="status">Loading history…</p>
        ) : current.error ? (
          <p role="alert" className="vet-error">
            {current.error}
          </p>
        ) : (
          <div className="vaccination-history">

            <h3>
              Vaccination history ({records.length})
            </h3>

            {!records.length && (
              <p>No vaccination records.</p>
            )}

            {records.map(r => (
              <article
                key={r.vaccinationId}
                className="clinical-item"
              >

                <h4>{r.vaccineName}</h4>

                <p>
                  {clinical(r) ? 'Clinical' : 'Personal'}
                  {' · #'}{r.vaccinationId}
                </p>

                <dl>
                  {fields.map(([k, label]) => (
                    <div key={k}>
                      <dt>{label}</dt>
                      <dd>{display(r[k])}</dd>
                    </div>
                  ))}
                </dl>

                {own(r) ? (
                  <div className="clinical-actions">

                    <button
                      type="button"
                      disabled={busy || !!form}
                      onClick={() => open(r)}
                    >
                      Correct record
                    </button>

                    <button
                      type="button"
                      disabled={busy || !!form}
                      className="clinical-secondary"
                      onClick={() => showAudit(r)}
                    >
                      View audit history
                    </button>

                  </div>
                ) : (
                  <p>Read-only</p>
                )}

              </article>
            ))}

          </div>
        )
      )}

      {audit && (
        <section className="clinical-item">

          <div className="clinical-heading">

            <h3>Audit history · #{audit.id}</h3>

            <button
              type="button"
              className="clinical-secondary"
              onClick={() => {
                auditRequest.current?.abort()
                setAudit(null)
              }}
            >
              Close
            </button>

          </div>

          {audit.error ? (
            <p role="alert">{audit.error}</p>
          ) : !audit.data ? (
            <p>Loading audit…</p>
          ) : audit.data.length === 0 ? (
            <p>No audit entries.</p>
          ) : (
            audit.data.map(entry => (
              <article
                className="clinical-item"
                key={entry.auditId}
              >

                <h4>{entry.action}</h4>

                <p>
                  {entry.changedAt
                    ? new Date(entry.changedAt).toLocaleString(
                        'en-IN',
                        { timeZone: 'Asia/Kolkata' }
                      )
                    : 'Time unavailable'}
                  {' IST · User #'}{entry.changedBy}
                </p>

                <p>
                  Reason: {display(entry.changeReason)}
                </p>

                {[
                  ...new Set([
                    ...Object.keys(entry.previousData || {}),
                    ...Object.keys(entry.newData || {})
                  ])
                ].map(k => (
                  <div
                    className="clinical-comparison"
                    key={k}
                  >

                    <strong>
                      {fields.find(f => f[0] === k)?.[1] || k}
                    </strong>

                    <div className="clinical-compare-grid">

                      {entry.previousData && (
                        <div>
                          <small>Previous</small>
                          <p>{display(entry.previousData[k])}</p>
                        </div>
                      )}

                      <div>
                        <small>New</small>
                        <p>{display(entry.newData?.[k])}</p>
                      </div>

                    </div>
                  </div>
                ))}

              </article>
            ))
          )}

        </section>
      )}

    </section>
  )
}
