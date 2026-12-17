import { API } from '../config/api'
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import './VeterinarianDashboard.css'
import VeterinarianClinicalWorkspace from './VeterinarianClinicalWorkspace'
import VeterinarianVaccinationWorkspace from './VeterinarianVaccinationWorkspace'


function HealthPassport({ animalId, token, refreshKey, navigate }) {
  const [section, setSection] = useState('medicalRecords')
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState(null)
  useEffect(() => {
    const controller = new AbortController()
    const load = async () => {
      setResult(null)
      try {
        const response = await fetch(`${API}/veterinarians/me/patients/${encodeURIComponent(animalId)}/health-passport`, {
          headers: { Authorization: `Bearer ${token}` },
          cache: 'no-store', signal: controller.signal,
        })
        if (controller.signal.aborted) return
        if (response.status === 401) {
          localStorage.removeItem('token')
          localStorage.removeItem('user')
          navigate('/login', { replace: true })
          return
        }
        if (response.status === 403) throw new Error('Medical access is unavailable. A qualifying confirmed or completed appointment is required.')
        if (response.status === 404) throw new Error('Patient not found.')
        if (!response.ok) throw new Error('Unable to load Health Passport.')
        const data = await response.json()
        if (!data || String(data.animalId) !== String(animalId) || !['medicalRecords', 'vaccinations', 'prescriptions', 'medicalDocuments'].every(key => Array.isArray(data[key]))) throw new Error('Invalid Health Passport response.')
        if (!controller.signal.aborted) setResult({ data, refreshKey, attempt })
      } catch (err) {
        if (!controller.signal.aborted) setResult({ error: err.message, refreshKey, attempt })
      }
    }
    load()
    return () => controller.abort()
  }, [animalId, token, refreshKey, attempt, navigate])
  const current = result?.refreshKey === refreshKey && result?.attempt === attempt ? result : null
  const sections = [ ['medicalRecords', 'Medical records'], ['vaccinations', 'Vaccinations'], ['prescriptions', 'Prescriptions'], ['medicalDocuments', 'Medical documents'] ]
  const date = value => value ? String(value).replace('T', ' ') : 'Not recorded'
  const due = value => {
    if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return 'Due date unavailable'
    const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date())
    const iso = ['year','month','day'].map(k => parts.find(p => p.type === k).value).join('-')
    const days = (Date.parse(value) - Date.parse(iso)) / 86400000
    return days < 0 ? 'Overdue' : days === 0 ? 'Due today' : days <= 7 ? 'Due soon' : 'Upcoming'
  }
  const fields = item => {
    switch (section) {
      case 'medicalRecords': return [['Type', item.recordType], ['Date', date(item.recordDate)], ['Diagnosis', item.diagnosis], ['Symptoms', item.symptoms], ['Treatment', item.treatment], ['Notes', item.notes], ['Veterinarian ID', item.vetId], ['Appointment ID', item.appointmentId]]
      case 'vaccinations':
  return [
    ['Vaccine', item.vaccineName],
    ['Dose', item.doseNumber],
    [
      'Record type',
      item.appointmentId != null ||
      item.administeredBy != null
        ? 'Clinical vaccination'
        : 'Personal vaccination'
    ],
    ['Veterinarian ID', item.administeredBy],
    ['Appointment ID', item.appointmentId],
    ['Administered', date(item.administeredDate)],
    ['Next due', date(item.nextDueDate)],
    ['Due indicator', due(item.nextDueDate)],
    ['Recorded status', item.status],
    ['Notes', item.notes]
  ]

      case 'prescriptions': return [['Medicine', item.medicineName], ['Dosage', item.dosage], ['Frequency', item.frequency], ['Start', date(item.startDate)], ['End', date(item.endDate)], ['Instructions', item.instructions], ['Veterinarian ID', item.vetId], ['Medical record ID', item.medicalRecordId]]
      default: return [['Document', item.documentName], ['Type', item.documentType], ['Verification', item.verificationStatus], ['Uploaded', date(item.uploadedAt)], ['Medical record ID', item.recordId]]
    }
  }
  return <section className="vet-passport">
    <div className="vet-passport-heading"><div><h3>Digital Health Passport</h3><p>Read-only medical information. Records may be unverified.</p></div><button type="button" className="vet-secondary-button" onClick={() => setAttempt(n => n + 1)}>Recheck access</button></div>
    {!current ? <p role="status">Checking medical access...</p> : current.error ? <p className="vet-error" role="alert">{current.error}</p> : <>
      <div className="vet-passport-tabs" aria-label="Medical sections">{sections.map(([key, label]) => <button type="button" key={key} className="vet-secondary-button" aria-pressed={section === key} onClick={() => setSection(key)}>{label} ({current.data[key].length})</button>)}</div>
      {section === 'medicalDocuments' && <p>Metadata only. Secure preview and download are not available yet.</p>}
      {current.data[section].length === 0 ? <p role="status">No records in this section.</p> : <div className="vet-passport-list">{current.data[section].map(item => <article className="vet-passport-record" key={item.recordId && section === 'medicalRecords' ? item.recordId : item.vaccinationId ?? item.prescriptionId ?? item.documentId}><dl>{fields(item).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value ?? 'Not recorded'}</dd></div>)}</dl></article>)}</div>}
    </>}
  </section>
}

function VeterinarianDashboard() {
  const navigate = useNavigate()

  const token = localStorage.getItem('token')
  const user = JSON.parse(localStorage.getItem('user') || '{}')

  const [appointments, setAppointments] = useState([])
  const [patients, setPatients] = useState([])
  const [species, setSpecies] = useState([])
  const [speciesError, setSpeciesError] = useState('')
  const [selectedPatientId, setSelectedPatientId] = useState(null)
  const [profileResult, setProfileResult] = useState(null)
  const [visitFilter, setVisitFilter] = useState('ALL')
  const [patientSearch, setPatientSearch] = useState('')
  const [speciesFilter, setSpeciesFilter] = useState('')
  const [genderFilter, setGenderFilter] = useState('')
  const [historicalPatients, setHistoricalPatients] = useState([])
  const [historyLoading, setHistoryLoading] = useState(true)
  const [historyError, setHistoryError] = useState('')
  const [patientsLoading, setPatientsLoading] = useState(true)
  const [patientError, setPatientError] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [activeTab, setActiveTab] = useState('overview')
  const [refreshKey, setRefreshKey] = useState(0)
  const [updatingId, setUpdatingId] = useState(null)
  const [actionError, setActionError] = useState('')
  const [actionMessage, setActionMessage] = useState('')
  const actionLock = useRef(false)
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(timer)
  }, [])

  useEffect(() => {
    if (!token) {
      navigate('/login', { replace: true })
      return
    }

    if (user.role !== 'VETERINARIAN') {
      navigate(
        user.role === 'ADMIN'
          ? '/admin/dashboard'
          : '/dashboard',
        { replace: true }
      )
      return
    }

    const controller = new AbortController()

    const loadAppointments = async () => {
      setLoading(true)
      setError('')

      try {
        const response = await fetch(
          `${API}/appointments/vet/mine`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
            signal: controller.signal,
          }
        )

        if (response.status === 401) {
          localStorage.removeItem('token')
          localStorage.removeItem('user')
          navigate('/login', { replace: true })
          return
        }

        if (response.status === 403) {
          throw new Error(
            'You are not authorized to access this workspace.'
          )
        }

        if (!response.ok) {
          throw new Error('Unable to load appointments.')
        }

        const data = await response.json()

        if (!Array.isArray(data)) {
          throw new Error('Invalid appointment response.')
        }

        if (!controller.signal.aborted) {
          setAppointments(data)
        }
      } catch (err) {
        if (!controller.signal.aborted) {
          setError(err.message)
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }

    const loadPatients = async () => {
      setPatientsLoading(true)
      setPatientError('')
      setPatients([])

      try {
        const response = await fetch(`${API}/veterinarians/me/patients`, {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
        })

        if (controller.signal.aborted) return

        if (response.status === 401) {
          localStorage.removeItem('token')
          localStorage.removeItem('user')
          navigate('/login', { replace: true })
          return
        }

        if (!response.ok) throw new Error('Unable to load patient profiles.')

        const data = await response.json()
        if (!Array.isArray(data)) throw new Error('Invalid patient response.')

        if (!controller.signal.aborted) {
          setPatients(data)
          setSpeciesFilter(previous => data.some(p => String(p.speciesId ?? 'unknown') === previous) ? previous : '')
          setGenderFilter(previous => data.some(p => (p.gender || 'UNKNOWN') === previous) ? previous : '')
        }
      } catch (err) {
        if (!controller.signal.aborted) setPatientError(err.message)
      } finally {
        if (!controller.signal.aborted) setPatientsLoading(false)
      }
    }

    const loadHistoricalPatients = async () => {
      setHistoryLoading(true)
      setHistoryError('')
      setHistoricalPatients([])
      try {
        const response = await fetch(`${API}/veterinarians/me/patients/history`, {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
        })
        if (controller.signal.aborted) return
        if (response.status === 401) {
          localStorage.removeItem('token')
          localStorage.removeItem('user')
          navigate('/login', { replace: true })
          return
        }
        if (!response.ok) throw new Error('Unable to load historical patient names.')
        const data = await response.json()
        if (!Array.isArray(data)) throw new Error('Invalid historical patient response.')
        if (!controller.signal.aborted) setHistoricalPatients(data)
      } catch (err) {
        if (!controller.signal.aborted) setHistoryError(err.message)
      } finally {
        if (!controller.signal.aborted) setHistoryLoading(false)
      }
    }

    const loadSpecies = async () => {
      setSpeciesError('')
      try {
        const response = await fetch(`${API}/species`, { signal: controller.signal })
        if (!response.ok) throw new Error('Species names unavailable.')
        const data = await response.json()
        if (!Array.isArray(data)) throw new Error('Invalid species response.')
        if (!controller.signal.aborted) setSpecies(data)
      } catch (err) {
        if (!controller.signal.aborted) setSpeciesError(err.message)
      }
    }

    loadSpecies()
    loadAppointments()
    loadPatients()
    loadHistoricalPatients()

    return () => controller.abort()
  }, [token, user.role, navigate, refreshKey])

  useEffect(() => {
    if (activeTab !== 'patients' || selectedPatientId === null || !token || user.role !== 'VETERINARIAN') return
    const controller = new AbortController()
    const loadProfile = async () => {
      setProfileResult(null)
      try {
        const response = await fetch(`${API}/veterinarians/me/patients/${encodeURIComponent(selectedPatientId)}`, {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
        })
        if (controller.signal.aborted) return
        if (response.status === 401) {
          localStorage.removeItem('token')
          localStorage.removeItem('user')
          navigate('/login', { replace: true })
          return
        }
        if (response.status === 403) throw new Error('You are not authorized to access this patient.')
        if (response.status === 404) throw new Error('Patient not found.')
        if (!response.ok) throw new Error('Unable to load patient profile.')
        const data = await response.json()
        if (!data || String(data.animalId) !== String(selectedPatientId)) throw new Error('Invalid patient profile response.')
        if (!controller.signal.aborted) setProfileResult({ id: selectedPatientId, refreshKey, token, data })
      } catch (err) {
        if (!controller.signal.aborted) setProfileResult({ id: selectedPatientId, refreshKey, token, error: err.message })
      }
    }
    loadProfile()
    return () => controller.abort()
  }, [activeTab, selectedPatientId, token, user.role, navigate, refreshKey])

  const currentProfile = profileResult?.id === selectedPatientId && profileResult?.refreshKey === refreshKey && profileResult?.token === token ? profileResult : null

  const patientVisits = appointments
    .filter(a => selectedPatientId !== null && String(a.animalId) === String(selectedPatientId))
    .sort((a, b) => String(`${b.appointmentDate}T${b.appointmentTime}`).localeCompare(`${a.appointmentDate}T${a.appointmentTime}`))
  const visibleVisits = patientVisits.filter(a => visitFilter === 'ALL' || a.status === visitFilter)

  const canComplete = appointment => {
    const scheduled = new Date(`${appointment.appointmentDate}T${appointment.appointmentTime}`)
    return Number.isFinite(scheduled.getTime()) && scheduled <= new Date()
  }

  const updateStatus = async (appointment, status) => {
    if (actionLock.current || loading || patientsLoading || !token) return
    if (status === 'COMPLETED' && !canComplete(appointment)) return
    if (status === 'CANCELLED' && !window.confirm('Cancel this appointment?')) return
    actionLock.current = true
    setUpdatingId(appointment.appointmentId)
    setActionError('')
    setActionMessage('')
    try {
      const response = await fetch(`${API}/appointments/vet/${appointment.appointmentId}/status`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      })
      if (response.status === 401) {
        localStorage.removeItem('token')
        localStorage.removeItem('user')
        navigate('/login', { replace: true })
        return
      }
      if (response.status === 403) throw new Error('You are not authorized to update this appointment.')
      if (response.status === 409) throw new Error('Appointment status has changed or this action is not allowed. Refreshing records.')
      if (response.status === 400) throw new Error('This status change is not valid at the current time.')
      if (!response.ok) throw new Error('Unable to update appointment status.')
      const updated = await response.json()
      if (String(updated.appointmentId) !== String(appointment.appointmentId) || updated.status !== status) {
        throw new Error('Unexpected appointment response. Refreshing records.')
      }
      setAppointments(previous => previous.map(item => item.appointmentId === appointment.appointmentId ? updated : item))
      setActionMessage(`Appointment #${appointment.appointmentId} updated to ${status}.`)
    } catch (err) {
      setActionError(err.message || 'Unable to update appointment.')
    } finally {
      setLoading(true)
      setPatientsLoading(true)
      setHistoryLoading(true)
      setRefreshKey(previous => previous + 1)
      setUpdatingId(null)
      actionLock.current = false
    }
  }

  const today = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0'),
  ].join('-')

  const todayAppointments = appointments.filter(
    appointment =>
      appointment.appointmentDate === today &&
      appointment.status !== 'CANCELLED'
  )

  const pendingAppointments = appointments.filter(
    appointment => appointment.status === 'PENDING'
  )

  const completedAppointments = appointments.filter(
    appointment => appointment.status === 'COMPLETED'
  )

  const patientById = new Map(
    patients.map(patient => [String(patient.animalId), patient])
  )

  const speciesById = new Map(species.map(item => [String(item.speciesId), item.speciesName || item.name]))
  const speciesName = id => speciesById.get(String(id)) || (id == null ? 'Unknown species' : `Species #${id}`)
  const patientSpecies = [...new Set(patients.map(p => String(p.speciesId ?? 'unknown')))]
  const patientGenders = [...new Set(patients.map(p => p.gender || 'UNKNOWN'))]
  const filteredPatients = patients.filter(patient => {
    const query = patientSearch.trim().toLowerCase()
    const matchesSearch = [patient.animalName, patient.breed, speciesName(patient.speciesId)]
      .some(value => String(value || '').toLowerCase().includes(query))
    return matchesSearch &&
      (!speciesFilter || String(patient.speciesId ?? 'unknown') === speciesFilter) &&
      (!genderFilter || (patient.gender || 'UNKNOWN') === genderFilter)
  })

  const historicalPatientById = new Map(
    historicalPatients.map(patient => [String(patient.animalId), patient])
  )

  const renderPatientIdentity = (animalId, includeHistory = false) => {
    const patient = patientById.get(String(animalId)) ||
      (includeHistory ? historicalPatientById.get(String(animalId)) : undefined)
    return (
      <h3 className="vet-patient-identity">
        {patient?.animalName || 'Patient'}{' '}
        <span className="vet-patient-id">#{animalId ?? 'Unknown'}</span>
      </h3>
    )
  }

  const upcomingAppointments = appointments
    .filter(appointment => {
      const appointmentDateTime = new Date(
        `${appointment.appointmentDate}T${appointment.appointmentTime}`
      )

      return (
        ['PENDING', 'CONFIRMED'].includes(appointment.status) &&
        appointmentDateTime >= now
      )
    })
    .sort(
      (a, b) =>
        new Date(`${a.appointmentDate}T${a.appointmentTime}`) -
        new Date(`${b.appointmentDate}T${b.appointmentTime}`)
    )

  const formatType = value =>
    String(value || 'UNKNOWN').replaceAll('_', ' ')

  const formatDate = value => {
    if (!value) return 'Not available'

    const date = new Date(`${value}T00:00:00`)

    if (Number.isNaN(date.getTime())) return value

    return date.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    })
  }

  const handleLogout = () => {
    localStorage.removeItem('token')
    localStorage.removeItem('user')
    navigate('/login', { replace: true })
  }

  const navigation = [
    { id: 'overview', icon: '▦', label: 'Overview' },
    { id: 'appointments', icon: '📅', label: 'Appointments' },
    { id: 'patients', icon: '🐾', label: 'Patients' },
    { id: 'records', icon: '📋', label: 'Medical Records' },
    { id: 'prescriptions', icon: '💊', label: 'Prescriptions' },
    { id: 'vaccinations', icon: '💉', label: 'Vaccinations' },
    { id: 'schedule', icon: '🕒', label: 'Schedule' },
    { id: 'profile', icon: '👤', label: 'Profile' },
  ]

  const statistics = [
    {
      label: "Today's appointments",
      value: todayAppointments.length,
      icon: '📅',
    },
    {
      label: 'Pending appointments',
      value: pendingAppointments.length,
      icon: '🕒',
    },
    {
      label: 'Assigned patients',
      value: patientsLoading || patientError ? '—' : patients.length,
      icon: '🐾',
    },
    {
      label: 'Completed visits',
      value: completedAppointments.length,
      icon: '✓',
    },
  ]

  const renderAppointments = items => {
    if (loading) {
      return <p>Loading appointments...</p>
    }

    if (error) {
      return <p className="vet-error">{error}</p>
    }

    if (items.length === 0) {
      return (
        <div className="vet-empty">
          <span>📅</span>
          <h3>No appointments found</h3>
          <p>Your assigned appointments will appear here.</p>
        </div>
      )
    }

    return (
      <div className="vet-appointment-list">
        {items.map(appointment => (
          <article
            className="vet-appointment-card"
            key={appointment.appointmentId}
          >
            <div className="vet-patient-icon">🐾</div>

            <div className="vet-appointment-info">
              {renderPatientIdentity(appointment.animalId, true)}

              <p>{formatType(appointment.appointmentType)}</p>

              <small>
                {formatDate(appointment.appointmentDate)}
                {' · '}
                {appointment.appointmentTime?.slice(0, 5)}
              </small>

              <small>
                Appointment #{appointment.appointmentId}
              </small>
            </div>

            <div className="vet-appointment-controls">
            <span
              className={`vet-status ${
                appointment.status?.toLowerCase() || 'unknown'
              }`}
            >
              {appointment.status}
            </span>
              {['PENDING', 'CONFIRMED'].includes(appointment.status) && (
                <div className="vet-appointment-actions">
                  {appointment.status === 'PENDING' && (
                    <button type="button" className="vet-action-button" disabled={updatingId !== null || loading || patientsLoading} onClick={() => updateStatus(appointment, 'CONFIRMED')}>Confirm</button>
                  )}
                  {appointment.status === 'CONFIRMED' && (
                    <button type="button" className="vet-action-button" disabled={updatingId !== null || loading || patientsLoading || !canComplete(appointment)} onClick={() => updateStatus(appointment, 'COMPLETED')}>Complete</button>
                  )}
                  <button type="button" className="vet-action-button vet-action-cancel" disabled={updatingId !== null || loading || patientsLoading} onClick={() => updateStatus(appointment, 'CANCELLED')}>Cancel</button>
                  {updatingId === appointment.appointmentId && <small>Updating...</small>}
                  {appointment.status === 'CONFIRMED' && !canComplete(appointment) && <small>Completion available after scheduled time.</small>}
                </div>
              )}
            </div>
          </article>
        ))}
      </div>
    )
  }

  if (!token || user.role !== 'VETERINARIAN') {
    return null
  }

  return (
    <div className="vet-dashboard">

      {/* Sidebar */}

      <aside className="vet-sidebar">
        <div className="vet-brand">
          <h2>Animal360</h2>
          <span>VETERINARIAN PORTAL</span>
        </div>

        <div className="vet-sidebar-profile">
          <div className="vet-avatar">🩺</div>

          <div>
            <strong>
              {user.fullName || 'Veterinarian'}
            </strong>
            <small>Veterinarian</small>
          </div>
        </div>

        <nav className="vet-navigation">
          {navigation.map(item => (
            <button
              key={item.id}
              type="button"
              className={`vet-nav-button ${
                activeTab === item.id ? 'active' : ''
              }`}
              onClick={() => { setSelectedPatientId(null); setProfileResult(null); setActiveTab(item.id) }}
            >
              <span>{item.icon}</span>
              {item.label}
            </button>
          ))}
        </nav>

        <button
          className="vet-logout"
          onClick={handleLogout}
        >
          ↪ Logout
        </button>
      </aside>

      {/* Main workspace */}

      <main className="vet-main">
        <header className="vet-header">
          <div>
            <span className="vet-eyebrow">
              VETERINARY WORKSPACE
            </span>

            <h1>
              {activeTab === 'overview'
                ? `Welcome, ${user.fullName || 'Veterinarian'}`
                : navigation.find(
                    item => item.id === activeTab
                  )?.label}
            </h1>

            <p>
              Providing better care for every companion.
            </p>
          </div>

          <button
            className="vet-refresh"
            disabled={loading || patientsLoading || historyLoading || updatingId !== null}
            onClick={() =>
              setRefreshKey(previous => previous + 1)
            }
          >
            {loading || patientsLoading || historyLoading ? 'Loading...' : '↻ Refresh'}
          </button>
        </header>

        {error && (
          <div className="vet-error">
            {error}
          </div>
        )}

        {patientError && (
          <div className="vet-error">{patientError} Patient names may be unavailable.</div>
        )}

        {historyError && (
          <div className="vet-error" role="alert">{historyError} Some appointment names may be unavailable.</div>
        )}

        {actionError && <div className="vet-error" role="alert">{actionError}</div>}
        {actionMessage && <div className="vet-action-success" role="status">{actionMessage}</div>}

        {/* Overview */}

        {activeTab === 'overview' && (
          <>
            <section className="vet-stat-grid">
              {statistics.map(stat => (
                <article
                  className="vet-stat-card"
                  key={stat.label}
                >
                  <span className="vet-stat-icon">
                    {stat.icon}
                  </span>

                  <p>{stat.label}</p>

                  <h2>
                    {stat.label === 'Assigned patients' ? stat.value : loading || error ? '—' : stat.value}
                  </h2>
                </article>
              ))}
            </section>

            <section className="vet-panel">
              <div className="vet-panel-header">
                <div>
                  <h2>Upcoming appointments</h2>
                  <p>Your next scheduled patient visits.</p>
                </div>

                <button
                  className="vet-secondary-button"
                  onClick={() =>
                    setActiveTab('appointments')
                  }
                >
                  View all
                </button>
              </div>

              {renderAppointments(
                upcomingAppointments.slice(0, 5)
              )}
            </section>
          </>
        )}

        {/* Appointments */}

        {activeTab === 'appointments' && (
          <section className="vet-panel">
            <div className="vet-panel-header">
              <div>
                <h2>Assigned appointments</h2>

                <p>
                  {loading || error
                    ? 'Appointment information'
                    : `${appointments.length} recorded appointments`}
                </p>
              </div>
            </div>

            {renderAppointments(appointments)}
          </section>
        )}

        {/* Patients */}
        {activeTab === 'patients' && selectedPatientId !== null && (
          <section className="vet-panel vet-patient-profile">
            <button type="button" className="vet-secondary-button" onClick={() => { setSelectedPatientId(null); setProfileResult(null) }}>← Back to patients</button>
            {!currentProfile ? <p role="status">Loading patient profile...</p> : currentProfile.error ? (
              <p className="vet-error" role="alert">{currentProfile.error}</p>
            ) : (
              <>
                <div className="vet-profile-heading">
                  <div className="vet-patient-icon">🐾</div>
                  <div><span className="vet-eyebrow">PATIENT PROFILE</span><h2>{currentProfile.data.animalName}</h2><p>{speciesName(currentProfile.data.speciesId)} · {currentProfile.data.breed || 'Breed not recorded'} · {formatType(currentProfile.data.gender)}</p><small>Patient #{currentProfile.data.animalId}</small></div>
                </div>
                <h3>Appointment summary</h3>
                <p>Visits assigned to you, including cancelled visits.</p>
                <div className="vet-profile-stat-grid">
                  {[
                    ['Total appointments', 'totalAppointments'],
                    ['Completed visits', 'completedAppointments'],
                    ['Pending', 'pendingAppointments'],
                    ['Confirmed', 'confirmedAppointments'],
                    ['Cancelled', 'cancelledAppointments'],
                  ].map(([label, key]) => <article className="vet-stat-card" key={key}><p>{label}</p><h2>{currentProfile.data[key] ?? '—'}</h2></article>)}
                </div>
                <h3>Patient information</h3>
                <dl className="vet-profile-fields">
                  {[
                    ['Name', currentProfile.data.animalName],
                    ['Species', speciesName(currentProfile.data.speciesId)],
                    ['Breed', currentProfile.data.breed || 'Not recorded'],
                    ['Gender', formatType(currentProfile.data.gender)],
                    ['Date of birth', formatDate(currentProfile.data.dateOfBirth)],
                  ].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
                </dl>
                <section className="vet-visit-history">
                  <h3>Appointment history</h3>
                  <p>Appointments assigned to you for this patient.</p>
                  {loading ? <p role="status">Loading appointment history...</p> : error ? (
                    <p className="vet-error" role="alert">Unable to load appointment history. Please refresh.</p>
                  ) : (
                    <>
                      <div className="vet-visit-filters" aria-label="Filter appointment history">
                        {['ALL', 'COMPLETED', 'PENDING', 'CONFIRMED', 'CANCELLED'].map(status => (
                          <button type="button" key={status} className="vet-secondary-button" aria-pressed={visitFilter === status} onClick={() => setVisitFilter(status)}>
                            {formatType(status)} ({status === 'ALL' ? patientVisits.length : patientVisits.filter(a => a.status === status).length})
                          </button>
                        ))}
                      </div>
                      <p role="status">Showing {visibleVisits.length} of {patientVisits.length} appointments</p>
                      {visibleVisits.length === 0 ? <p>{patientVisits.length === 0 ? 'No appointments recorded.' : 'No appointments match this status.'}</p> : (
                        <div className="vet-visit-list">
                          {visibleVisits.map(visit => (
                            <article className="vet-visit-card" key={visit.appointmentId}>
                              <div className="vet-visit-heading">
                                <div><h4>{formatType(visit.appointmentType)}</h4><p>{formatDate(visit.appointmentDate)} · {visit.appointmentTime?.slice(0, 5) || 'Time unavailable'}</p><small>Appointment #{visit.appointmentId}</small></div>
                                <span className={`vet-status ${visit.status?.toLowerCase() || 'unknown'}`}>{formatType(visit.status)}</span>
                              </div>
                              <p className="vet-visit-notes"><strong>Notes:</strong> {visit.notes || 'No additional notes'}</p>
                            </article>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                </section>
                <HealthPassport key={`${selectedPatientId}:${token}`} animalId={selectedPatientId} token={token} refreshKey={refreshKey} navigate={navigate} />
              </>
            )}
          </section>
        )}
        {activeTab === 'patients' && selectedPatientId === null && (
          <section className="vet-panel">
            <h2>Assigned patients</h2>
            <p>Patients associated with your appointments.</p>
            {patientsLoading ? (
              <p>Loading patients...</p>
            ) : patientError ? (
              <p>Patient information unavailable.</p>
            ) : patients.length === 0 ? (
              <p>No assigned patients found.</p>
            ) : (
              <>
                {speciesError && <p role="status">{speciesError} Species IDs are shown instead.</p>}
                <div className="vet-patient-filters">
                  <label>Search patients
                    <input type="search" value={patientSearch} onChange={event => setPatientSearch(event.target.value)} placeholder="Name, breed or species" />
                  </label>
                  <label>Species
                    <select value={speciesFilter} onChange={event => setSpeciesFilter(event.target.value)}>
                      <option value="">All species</option>
                      {patientSpecies.map(id => <option key={id} value={id}>{speciesName(id === 'unknown' ? null : id)}</option>)}
                    </select>
                  </label>
                  <label>Gender
                    <select value={genderFilter} onChange={event => setGenderFilter(event.target.value)}>
                      <option value="">All genders</option>
                      {patientGenders.map(gender => <option key={gender} value={gender}>{formatType(gender)}</option>)}
                    </select>
                  </label>
                  <button type="button" className="vet-secondary-button" onClick={() => { setPatientSearch(''); setSpeciesFilter(''); setGenderFilter('') }}>Clear filters</button>
                </div>
                <p role="status">Showing {filteredPatients.length} of {patients.length} assigned patients</p>
                {filteredPatients.length === 0 ? (
                  <div className="vet-empty"><h3>No matching patients</h3><p>Try another search or clear the filters.</p></div>
                ) : (
                  <div className="vet-patient-grid">
                    {filteredPatients.map(patient => (
                      <article className="vet-patient-card" key={patient.animalId}>
                        <div className="vet-patient-icon">🐾</div>
                        {renderPatientIdentity(patient.animalId)}
                        <p>{speciesName(patient.speciesId)} · {patient.breed || 'Breed not recorded'} · {formatType(patient.gender)}</p>
                        <p>Date of birth: {formatDate(patient.dateOfBirth)}</p>
                        <p>{loading || error ? '—' : appointments.filter(appointment => String(appointment.animalId) === String(patient.animalId) && appointment.status !== 'CANCELLED').length} associated appointments</p>
                        <button type="button" className="vet-secondary-button" onClick={() => { setProfileResult(null); setVisitFilter('ALL'); setSelectedPatientId(patient.animalId) }}>View patient profile</button>
                      </article>
                    ))}
                  </div>
                )}
              </>
            )}
          </section>
        )}

        {/* Profile */}

        {activeTab === 'profile' && (
      <section className="vet-panel">
        <h2>Veterinarian profile</h2>

            <div className="vet-profile-details">
              <p>
                <strong>Full name:</strong>{' '}
                {user.fullName || 'Not available'}
              </p>

              <p>
                <strong>Email:</strong>{' '}
                {user.email || 'Not available'}
              </p>

              <p>
                <strong>Role:</strong> Veterinarian
              </p>
            </div>
          </section>
        )}

        {['records', 'prescriptions'].includes(activeTab) && !loading && !patientsLoading && !error && !patientError && (
          <VeterinarianClinicalWorkspace key={`${activeTab}:${token}:${refreshKey}`} api={API} token={token} navigate={navigate} appointments={appointments} patients={patients} mode={activeTab} refreshKey={refreshKey} />
        )}
{activeTab === 'vaccinations' && !loading && !patientsLoading && !error && !patientError && (
  <VeterinarianVaccinationWorkspace
    key={`${activeTab}:${token}:${refreshKey}`}
    api={API}
    token={token}
    navigate={navigate}
    appointments={appointments}
    patients={patients}
    now={now}
  />
)}

        {/* Upcoming modules */}

        {[
          
          'schedule',
        ].includes(activeTab) && (
          <section className="vet-panel">
            <div className="vet-empty">
              <span>🛠️</span>

              <h3>
                {
                  navigation.find(
                    item => item.id === activeTab
                  )?.label
                }
              </h3>

              <p>
                This module is currently under development.
              </p>
            </div>
          </section>
        )}

        <footer className="vet-footer">
          Animal360 · Veterinary Workspace
        </footer>
      </main>
    </div>
  )
}

export default VeterinarianDashboard