import { useState, useRef } from 'react'
import {
  HeartPulse, PawPrint, CalendarDays,
  Pill, LockKeyhole, LogOut, RefreshCw
} from 'lucide-react'
import './OneHealthDashboard.css'

const systems = {
  human: {
    title: 'Human Healthcare',
    login: '/human-api/login',
    workspace: 'http://localhost:5174',
    icon: HeartPulse
  },
  animal: {
    title: 'Animal Healthcare',
    login: '/animal-api/auth/login',
    workspace: 'http://localhost:5173',
    icon: PawPrint
  }
}

async function getData(url, token) {
  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`
    },
    cache: 'no-store'
  })

  if (response.status === 401) {
    throw new Error('Session expired. Reconnect your account.')
  }

  if (!response.ok) {
    throw new Error(`Unable to retrieve records (${response.status}).`)
  }

  return response.json()
}

function requireList(value) {
  if (!Array.isArray(value)) {
    throw new Error('Unexpected records format.')
  }

  return value
}

async function loadRecords(type, token) {
  if (type === 'human') {
    const [profile, appointments, medications] =
      await Promise.all([
        getData('/human-api/patients/me', token),
        getData('/human-api/appointments/mine', token),
        getData('/human-api/medications', token)
      ])

    return {
      name: profile.full_name,
      appointments: requireList(appointments),
      medications: requireList(medications)
    }
  }

  const animals = requireList(
    await getData('/animal-api/animals', token)
  )

  const appointmentGroups = await Promise.all(
    animals.map(async animal => {
      const appointments = requireList(
        await getData(
          `/animal-api/appointments/animal/${animal.animalId}`,
          token
        )
      )

      return appointments.map(appointment => ({
        ...appointment,
        animalName: animal.animalName
      }))
    })
  )

  return {
    animals,
    appointments: appointmentGroups.flat()
  }
}

function AccountPanel({ type }) {
  const system = systems[type]
  const Icon = system.icon

  const tokenRef = useRef(null)
  const busyRef = useRef(false)

  const [records, setRecords] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function connect(event) {
    event.preventDefault()

    if (busyRef.current) return

    const form = event.currentTarget
    const fields = new FormData(form)

    busyRef.current = true
    setBusy(true)
    setError('')
    setRecords(null)
    tokenRef.current = null

    try {
      const response = await fetch(system.login, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          email: fields.get('email'),
          password: fields.get('password')
        })
      })

      if (!response.ok) {
        throw new Error('Login failed. Check your account credentials.')
      }

      const login = await response.json()

      if (type === 'animal' && login.role !== 'OWNER') {
        throw new Error('An animal OWNER account is required.')
      }

      const token = type === 'human'
        ? login.access_token
        : login.token

      if (typeof token !== 'string' || !token) {
        throw new Error('Authentication token was not received.')
      }

      const data = await loadRecords(type, token)

      tokenRef.current = token
      setRecords(data)
    } catch (err) {
      tokenRef.current = null
      setError(err.message)
    } finally {
      form.reset()
      busyRef.current = false
      setBusy(false)
    }
  }

  async function refresh() {
    if (busyRef.current || !tokenRef.current) return

    busyRef.current = true
    setBusy(true)
    setError('')

    try {
      setRecords(await loadRecords(type, tokenRef.current))
    } catch (err) {
      tokenRef.current = null
      setRecords(null)
      setError(err.message)
    } finally {
      busyRef.current = false
      setBusy(false)
    }
  }
async function openWorkspace() {
  if (busyRef.current || !tokenRef.current) return

  const origin = new URL(system.workspace).origin
  const destination = type === 'human'
    ? `${origin}/?handoff=1`
    : `${origin}/session-handoff`

  const popup = window.open('about:blank', '_blank')

  if (!popup) {
    setError('Please allow pop-ups for CareLoop.')
    return
  }

  busyRef.current = true
  setBusy(true)
  setError('')

  const controller = new AbortController()

  let timer
  let issued = false

  function cleanup() {
    clearTimeout(timer)
    window.removeEventListener('message', receive)
    controller.abort()
    busyRef.current = false
    setBusy(false)
  }

  function fail(message) {
    cleanup()
    setError(message)
    popup.close()
  }

  async function receive(event) {
    if (
      event.origin !== origin ||
      event.source !== popup ||
      !event.data
    ) return

    if (event.data.type === 'CARELOOP_COMPLETE' && issued) {
      cleanup()
      return
    }

    if (event.data.type === 'CARELOOP_ERROR' && issued) {
      fail('Workspace authentication failed. Please retry.')
      return
    }

    if (
      event.data.type !== 'CARELOOP_READY' ||
      issued ||
      !/^[a-f0-9]{64}$/.test(event.data.nonce || '')
    ) return

    issued = true

    const endpoint = type === 'human'
      ? '/human-api/auth/handoff/issue'
      : '/animal-api/auth/handoff/issue'

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${tokenRef.current}`
        },
        cache: 'no-store',
        signal: controller.signal
      })

      if (!response.ok) {
        throw new Error('Unable to authenticate workspace.')
      }

      const data = await response.json()

      if (!/^[A-Za-z0-9_-]{43}$/.test(data.code || '')) {
        throw new Error('Invalid authentication code.')
      }

      if (controller.signal.aborted) return

      popup.postMessage({
        type: 'CARELOOP_HANDOFF',
        nonce: event.data.nonce,
        code: data.code
      }, origin)

    } catch (error) {
      if (!controller.signal.aborted) {
        fail(error.message)
      }
    }
  }

  window.addEventListener('message', receive)

  timer = setTimeout(() => {
    fail('Workspace connection timed out. Please retry.')
  }, 30000)

  popup.location.replace(destination)
}

  function disconnect() {
    tokenRef.current = null
    setRecords(null)
    setError('')
  }

  return (
    <article className={`oh-account oh-${type}`}>
      <div className="oh-account-header">
        <Icon size={28} />
        <h3>{system.title}</h3>
        <span className="oh-status">
          {records ? 'Connected' : 'Not connected'}
        </span>
      </div>

      {error && (
        <div className="oh-error" role="alert">
          {error}
        </div>
      )}

      {!records ? (
        <form className="oh-login" onSubmit={connect}>
          <p>
            Connect your existing {type === 'human'
              ? 'patient'
              : 'animal owner'} account.
          </p>

          <label>
            Email address
            <input
              name="email"
              type="email"
              autoComplete="username"
              required
              disabled={busy}
            />
          </label>

          <label>
            Password
            <input
              name="password"
              type="password"
              autoComplete="current-password"
              required
              disabled={busy}
            />
          </label>

          <button disabled={busy}>
            <LockKeyhole size={17} />
            {busy ? 'Connecting...' : 'Connect account'}
          </button>
        </form>
      ) : (
        <>
          <h4>
            {type === 'human'
              ? records.name
              : 'Your animal health records'}
          </h4>

          <div className="oh-stats">
            <div>
              <CalendarDays size={21} />
              <strong>{records.appointments.length}</strong>
              <span>Appointment records</span>
            </div>

            <div>
              {type === 'human'
                ? <Pill size={21} />
                : <PawPrint size={21} />}

              <strong>
                {type === 'human'
                  ? records.medications.length
                  : records.animals.length}
              </strong>

              <span>
                {type === 'human'
                  ? 'Medication records'
                  : 'Registered animals'}
              </span>
            </div>
          </div>

          {type === 'animal' && (
            <div className="oh-records">
              <h4>My animals</h4>

              {records.animals.length === 0 && (
                <p>No registered animals.</p>
              )}

              {records.animals.map(animal => (
                <div
                  className="oh-record"
                  key={animal.animalId}
                >
                  <PawPrint size={18} />
                  <div>
                    <strong>{animal.animalName}</strong>
                    <small>{animal.breed || 'Breed not specified'}</small>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="oh-actions">
            <button onClick={refresh} disabled={busy}>
              <RefreshCw size={16} />
              {busy ? 'Refreshing...' : 'Refresh'}
            </button>

            <button onClick={disconnect} disabled={busy}>
              <LogOut size={16} />
              Disconnect
            </button>
          </div>

         
         <button
  type="button"
  className="oh-workspace"
  onClick={openWorkspace}
  disabled={busy}
>
  {busy
    ? 'Please wait...'
    : 'View detailed healthcare records'}
</button>
        </>
      )}
    </article>
  )
}

export default function OneHealthDashboard() {
  return (
    <section id="dashboard" className="oh-dashboard">
      <div className="section-heading">
        <span>UNIFIED HEALTHCARE</span>
        <h2>Your One Health dashboard</h2>
        <p>
          Connect your accounts to view human and animal
          healthcare information in one place.
        </p>
      </div>

      <div className="oh-notice">
        <LockKeyhole size={22} />
        <p>
          Separate authentication. Read-only access.
          No medical records are sent to AI providers
          by this dashboard. Use fictional demo accounts.
        </p>
      </div>

      <div className="oh-grid">
        <AccountPanel type="human" />
        <AccountPanel type="animal" />
      </div>
    </section>
  )
}