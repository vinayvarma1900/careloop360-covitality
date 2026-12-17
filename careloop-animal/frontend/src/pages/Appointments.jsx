import { API } from '../config/api'

import { useEffect, useState, useCallback } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import '../App.css'

const canModifyAppointment = (appointment) =>
  ['PENDING', 'CONFIRMED'].includes(appointment?.status)

function Appointments() {
  const token = localStorage.getItem('token')
  const [searchParams] = useSearchParams()
  const animalIdFromUrl = searchParams.get('animalId')

  const [animals, setAnimals] = useState([])
    const [clinics, setClinics] = useState([])
    const [allVeterinarians, setAllVeterinarians] = useState([])
const [allDiagnosticServices, setAllDiagnosticServices] = useState([])
  const [veterinarians, setVeterinarians] = useState([])
  const [diagnosticServices, setDiagnosticServices] = useState([])
  const [providersLoading, setProvidersLoading] = useState(false)
  const [appointments, setAppointments] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState(null)

 const [formData, setFormData] = useState({
  animalId: animalIdFromUrl || '',
  clinicId: '',
  vetId: '',
  serviceId: '',
  appointmentType: 'GENERAL_CHECKUP',
  appointmentDate: '',
  appointmentTime: '',
  notes: '',
})

  const loadData = useCallback(async () => {
    try {
      setLoading(true)
      setError('')

      const animalResponse = await fetch(
        `${API}/animals`,
        { headers: { Authorization: `Bearer ${token}` } }
      )

      if (!animalResponse.ok) {
        throw new Error('Unable to load your animals. Please log in again.')
      }

      const animalData = await animalResponse.json()
      setAnimals(animalData)

      const [allVetResponse, allDiagnosticResponse] =
  await Promise.all([
    fetch(`${API}/veterinarians`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }),

    fetch(`${API}/diagnostic-services`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }),
  ])

if (allVetResponse.ok) {
  setAllVeterinarians(await allVetResponse.json())
}

if (allDiagnosticResponse.ok) {
  setAllDiagnosticServices(
    await allDiagnosticResponse.json()
  )
}

      const clinicResponse = await fetch(
  `${API}/clinics`,
  {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  }
)

if (!clinicResponse.ok) {
  throw new Error('Unable to load verified clinics.')
}

const clinicData = await clinicResponse.json()
setClinics(clinicData)

      // Automatically select the animal passed from Health Passport.
      const requestedAnimal = animalData.find(
        (animal) => String(animal.animalId) === String(animalIdFromUrl)
      )

      if (requestedAnimal) {
        setFormData((previous) => ({
          ...previous,
          animalId: String(requestedAnimal.animalId),
        }))
      }

      const results = await Promise.all(
        animalData.map(async (animal) => {
          const response = await fetch(
            `${API}/appointments/animal/${animal.animalId}`,
            { headers: { Authorization: `Bearer ${token}` } }
          )

          if (!response.ok) {
            throw new Error(
              `Unable to load appointments for ${animal.animalName}.`
            )
          }

          return response.json()
        })
      )

      setAppointments(results.flat())
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [token, animalIdFromUrl])

  useEffect(() => {
    if (!token) {
      window.location.href = '/login'
      return
    }

    const timer = setTimeout(() => {
      loadData()
    }, 0)

    return () => clearTimeout(timer)
  }, [token, loadData])

  useEffect(() => {
  const clinicId = formData.clinicId

  if (!clinicId || !token) return

  const controller = new AbortController()

  const loadProviders = async () => {
    setProvidersLoading(true)

    try {
      const headers = {
        Authorization: `Bearer ${token}`,
      }

      const [vetResponse, diagnosticResponse] = await Promise.all([
        fetch(
          `${API}/veterinarians/clinic/${clinicId}`,
          { headers, signal: controller.signal }
        ),
        fetch(
          `${API}/diagnostic-services/clinic/${clinicId}`,
          { headers, signal: controller.signal }
        ),
      ])

      if (!vetResponse.ok || !diagnosticResponse.ok) {
        throw new Error('Unable to load clinic services.')
      }

      const vetData = await vetResponse.json()
      const diagnosticData = await diagnosticResponse.json()

      if (!controller.signal.aborted) {
        setVeterinarians(vetData)
        setDiagnosticServices(diagnosticData)
      }
    } catch (err) {
      if (!controller.signal.aborted) {
        setError(err.message)
        setVeterinarians([])
        setDiagnosticServices([])
      }
    } finally {
      if (!controller.signal.aborted) {
        setProvidersLoading(false)
      }
    }
  }

  const timer = setTimeout(loadProviders, 0)

  return () => {
    clearTimeout(timer)
    controller.abort()
  }
}, [formData.clinicId, token])

const selectedClinic = clinics.find(
  (clinic) =>
    String(clinic.clinicId) === String(formData.clinicId)
)

const editingAppointment = appointments.find(
  (appointment) => appointment.appointmentId === editingId
)

const canAssignVeterinarian = Boolean(
  editingAppointment &&
  editingAppointment.status === 'PENDING' &&
  !editingAppointment.vetId &&
  editingAppointment.appointmentType !== 'DIAGNOSTIC'
)

  const handleChange = (event) => {
  const { name, value } = event.target

  if (name === 'clinicId') {
    setVeterinarians([])
    setDiagnosticServices([])
    setProvidersLoading(Boolean(value))
    setError('')
  }

  setFormData((previous) => ({
    ...previous,
    [name]: value,

    ...(name === 'clinicId' || name === 'appointmentType'
      ? {
          vetId: '',
          serviceId: '',
        }
      : {}),
  }))
}

const resetForm = () => {
  setFormData({
    animalId: animalIdFromUrl || '',
    clinicId: '',
    vetId: '',
    serviceId: '',
    appointmentType: 'GENERAL_CHECKUP',
    appointmentDate: '',
    appointmentTime: '',
    notes: '',
  })

  setVeterinarians([])
  setDiagnosticServices([])
  setProvidersLoading(false)
  setEditingId(null)
  setShowForm(false)
}

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (editingId && !canModifyAppointment(editingAppointment)) {
      setMessage('')
      setError('This appointment can no longer be edited.')
      return
    }
    setSaving(true)
    setError('')
    setMessage('')

    try {
const payload = editingId
  ? {
      appointmentDate: formData.appointmentDate,
      appointmentTime: formData.appointmentTime,
      notes: formData.notes,

      ...(canAssignVeterinarian && formData.vetId
        ? { vetId: Number(formData.vetId) }
        : {}),
    }
  : {
      animalId: Number(formData.animalId),
      clinicId: Number(formData.clinicId),
      appointmentType: formData.appointmentType,
      appointmentDate: formData.appointmentDate,
      appointmentTime: formData.appointmentTime,
      notes: formData.notes,

      vetId:
        formData.appointmentType !== 'DIAGNOSTIC'
          ? Number(formData.vetId)
          : null,

      serviceId:
        formData.appointmentType === 'DIAGNOSTIC'
          ? Number(formData.serviceId)
          : null,
    }

      const url = editingId
        ? `${API}/appointments/${editingId}`
        : `${API}/appointments`

      const response = await fetch(url, {
        method: editingId ? 'PUT' : 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      })

      if (!response.ok) {
        const details = await response.text()
        throw new Error(details || 'Unable to save appointment.')
      }

      setMessage(
        editingId
          ? 'Appointment updated successfully!'
          : 'Appointment booked successfully!'
      )

      resetForm()
      await loadData()
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

const handleEdit = (appointment) => {
  if (!canModifyAppointment(appointment)) {
    setMessage('')
    setError('This appointment can no longer be edited.')
    return
  }

  setFormData({
    animalId: String(appointment.animalId),
    clinicId: String(appointment.clinicId),
    vetId: appointment.vetId
      ? String(appointment.vetId)
      : '',
    serviceId: appointment.serviceId
      ? String(appointment.serviceId)
      : '',
    appointmentType: appointment.appointmentType,
    appointmentDate: appointment.appointmentDate,
    appointmentTime: String(
      appointment.appointmentTime
    ).slice(0, 5),
    notes: appointment.notes || '',
  })

  setEditingId(appointment.appointmentId)
  setShowForm(true)
  setError('')
  setMessage('')
  window.scrollTo({
  top: 0,
  behavior: 'smooth',
})
}

  const handleCancel = async (appointmentId) => {
    const appointment = appointments.find(
      (item) => String(item.appointmentId) === String(appointmentId)
    )
    if (!canModifyAppointment(appointment)) {
      setMessage('')
      setError('This appointment can no longer be cancelled.')
      return
    }

    const confirmed = window.confirm(
      'Are you sure you want to cancel this appointment?'
    )

    if (!confirmed) return

    try {
      const response = await fetch(
        `${API}/appointments/${appointmentId}/cancel`,
        {
          method: 'PUT',
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      )

      const result = await response.text()

      if (!response.ok) {
        throw new Error(result || 'Unable to cancel appointment.')
      }

      setMessage('Appointment cancelled successfully!')
      setError('')
      await loadData()
    } catch (err) {
      setError(err.message || 'Unable to cancel appointment.')
      setMessage('')
    }
  }

  return (
    <div className="animals-page">
      <header className="animals-header">
        <div>
          <Link to="/dashboard" className="auth-logo">
            Animal<span>360</span>
          </Link>

          <span className="eyebrow">VETERINARY CARE</span>
          <h1>Appointments</h1>
          <p>Plan your companion's next visit with confidence.</p>
        </div>

        <Link to="/dashboard" className="animals-back-link">
          ← Dashboard
        </Link>
      </header>

      <main className="animals-content">
        <div className="animals-toolbar">
          <div>
            <h2>Your appointments</h2>
            <p>
              {appointments.length} scheduled or recorded appointments
            </p>
          </div>

          <button
            type="button"
            className="auth-button animals-add-button"
            onClick={() => {
              if (showForm) {
                resetForm()
              } else {
                resetForm()
                setError('')
                setMessage('')
                setShowForm(true)
              }
            }}
          >
            {showForm ? 'Close form' : '+ Book appointment'}
          </button>
        </div>

        {message && <p className="animals-success">{message}</p>}
        {error && <p className="animals-error">{error}</p>}

        {showForm && (
          <section className="animals-form-card">
            <h2>{editingId ? 'Update appointment' : 'Book a visit'}</h2>
            <p>Choose your companion and preferred appointment time.</p>

            <form onSubmit={handleSubmit}>
              <label>Choose your animal *</label>

              <select
                name="animalId"
                value={formData.animalId}
                onChange={handleChange}
                required
                disabled={Boolean(editingId)}
              >
                <option value="">Select your animal</option>

                {animals.map((animal) => (
                  <option
                    key={animal.animalId}
                    value={animal.animalId}
                  >
                    {animal.animalName}
                  </option>
                ))}
              </select>
              <label>Choose a clinic *</label>

              <select
                name="clinicId"
                value={formData.clinicId || ''}
                onChange={handleChange}
                required
                disabled={Boolean(editingId)}
              >
                <option value="">Select a clinic</option>

                {clinics.map((clinic) => (
                  <option
                    key={clinic.clinicId}
                    value={clinic.clinicId}
                  >
                    {clinic.clinicName} — {clinic.city}
                  </option>
                ))}
              </select>

              {selectedClinic && (
                <div className="animal-card-details">
                  <p>
                    <strong>Address:</strong> {selectedClinic.address}
                  </p>

                  <p>
                    <strong>Operating hours:</strong>{' '}
                    {selectedClinic.openingTime?.slice(0, 5) || 'Not specified'}
                    {' – '}
                    {selectedClinic.closingTime?.slice(0, 5) || 'Not specified'}
                  </p>

                  <p>
                    <strong>Phone:</strong>{' '}
                    {selectedClinic.phone || 'Not available'}
                  </p>
                </div>
              )}

              <label>Appointment type *</label>

              <select
                name="appointmentType"
                value={formData.appointmentType}
                onChange={handleChange}
                required
                disabled={Boolean(editingId)}
              >
                <option value="GENERAL_CHECKUP">General Checkup</option>
                <option value="CONSULTATION">Veterinarian Consultation</option>
                <option value="VACCINATION">Vaccination</option>
                <option value="DIAGNOSTIC">Diagnostic</option>
                <option value="FOLLOW_UP">Follow-up</option>
                <option value="EMERGENCY">Emergency</option>
              </select>

{providersLoading && (
  <p>Loading clinic services...</p>
)}

{formData.appointmentType !== 'DIAGNOSTIC' && (
  <>
    <label>Choose a veterinarian *</label>

    <select
      name="vetId"
      value={formData.vetId || ''}
      onChange={handleChange}
      required
      disabled={
        !formData.clinicId ||
        providersLoading ||
        (Boolean(editingId) && !canAssignVeterinarian)
      }
    >
      <option value="">Select a veterinarian</option>

      {veterinarians.map((vet) => (
        <option key={vet.vetId} value={vet.vetId}>
          {vet.fullName} — {vet.specialization}
        </option>
      ))}
    </select>
  </>
)}

{formData.appointmentType === 'DIAGNOSTIC' && (
  <>
    <label>Choose a diagnostic service *</label>

                <select
                  name="serviceId"
                  value={formData.serviceId || ''}
                  onChange={handleChange}
                  required
                  disabled={
                    !formData.clinicId ||
                    providersLoading ||
                    Boolean(editingId)
                  }
                >
                  <option value="">Select a diagnostic service</option>

                  {diagnosticServices.map((service) => (
                    <option
                      key={service.serviceId}
                      value={service.serviceId}
                    >
                      {service.serviceName} — ₹{service.price}
                    </option>
                  ))}
                </select>
              </>
            )}

              <label>Preferred date *</label>

              <input
                type="date"
                name="appointmentDate"
                value={formData.appointmentDate}
                onChange={handleChange}
                min={new Date().toLocaleDateString('en-CA')}
                required
              />

              <label>Preferred time *</label>

              <input
                type="time"
                name="appointmentTime"
                value={formData.appointmentTime}
                onChange={handleChange}
                required
              />

              <label>Additional notes</label>

              <textarea
                name="notes"
                value={formData.notes}
                onChange={handleChange}
                placeholder="Describe the reason for your visit..."
                rows="4"
              />

              <button
                className="auth-button"
                type="submit"
                disabled={
                  saving ||
                  providersLoading ||
                  animals.length === 0 ||
                  (!editingId && (
                    !formData.clinicId ||
                    (formData.appointmentType !== 'DIAGNOSTIC' &&
                      !formData.vetId) ||
                    (formData.appointmentType === 'DIAGNOSTIC' &&
                      !formData.serviceId)
                  ))
                }
              >
                {saving
                  ? 'Saving...'
                  : editingId
                    ? 'Update appointment'
                    : 'Confirm booking'}
              </button>
            </form>
          </section>
        )}

        {loading ? (
          <p className="animals-loading">Loading appointments...</p>
        ) : appointments.length === 0 ? (
          <div className="animals-empty">
            <span>🗓️</span>
            <h3>No appointments yet</h3>
            <p>Book a veterinary visit for your companion.</p>
          </div>
        ) : (
          <div className="animals-grid">
            {appointments.map((appointment) => {
              const animal = animals.find(
                (item) => item.animalId === appointment.animalId
              )

              const clinic = clinics.find(
                (item) => item.clinicId === appointment.clinicId
              )

              const vet = allVeterinarians.find(
                (item) => item.vetId === appointment.vetId
              )

              const diagnostic = allDiagnosticServices.find(
                (item) => item.serviceId === appointment.serviceId
              )

              return (
                <article
                  className="animal-profile-card"
                  key={appointment.appointmentId}
                >
                  <div className="animal-card-icon">🩺</div>

                 <span
                    className={`eyebrow appointment-status ${appointment.status?.toLowerCase()}`}
                  >
                    {appointment.status}
                  </span>

                  <h3>{animal?.animalName || 'Your animal'}</h3>

                  <p>
                    {appointment.appointmentType?.replaceAll('_', ' ')}
                  </p>

                  <div className="animal-card-details">
                    <span>
                      {appointment.appointmentDate} at{' '}
                      {String(appointment.appointmentTime).slice(0, 5)}
                    </span>
                  </div>

                  <div className="animal-card-details">
                    <p>
                      <strong>Clinic:</strong>{' '}
                      {clinic?.clinicName || 'Clinic unavailable'}
                    </p>

                    {appointment.vetId && (
                      <p>
                        <strong>Veterinarian:</strong>{' '}
                        {vet?.fullName || 'Veterinarian unavailable'}
                      </p>
                    )}

                    {appointment.serviceId && (
                      <p>
                        <strong>Diagnostic service:</strong>{' '}
                        {diagnostic?.serviceName || 'Service unavailable'}
                      </p>
                    )}
                  </div>

                  <p>{appointment.notes || 'No additional notes'}</p>

                  <button
                    className="auth-button"
                    type="button"
                    onClick={() => handleEdit(appointment)}
                    disabled={!canModifyAppointment(appointment)}
                  >
                    Edit appointment
                  </button>

                  <button
                    className="auth-button"
                    type="button"
                    onClick={() => handleCancel(appointment.appointmentId)}
                    disabled={!canModifyAppointment(appointment)}
                  >
                    {appointment.status === 'CANCELLED'
                      ? 'Cancelled'
                      : appointment.status === 'COMPLETED'
                        ? 'Completed'
                        : 'Cancel appointment'}
                  </button>
                </article>
              )
            })}
          </div>
        )}
      </main>
    </div>
  )
}

export default Appointments
