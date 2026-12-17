import { API } from '../config/api'

import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import '../App.css'

const isClinical = v => v?.administeredBy != null || v?.appointmentId != null

const formatDate = (date) => {
  if (!date) return 'Not specified'

  const [year, month, day] = date.split('-')

  const monthNames = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
  ]

  return Number(day) + ' ' + monthNames[Number(month) - 1] + ' ' + year
}

const emptyForm = {
  vaccineName: '',
  doseNumber: '1',
  administeredDate: '',
  nextDueDate: '',
  status: 'PENDING',
  notes: '',
}

function Vaccinations() {
  const token = localStorage.getItem('token')
  const [searchParams] = useSearchParams()
  const animalIdFromUrl = searchParams.get('animalId')

  const [animals, setAnimals] = useState([])
const [selectedAnimalId, setSelectedAnimalId] = useState(
  animalIdFromUrl || ''
)
  const [vaccinations, setVaccinations] = useState([])
  const [loadingAnimals, setLoadingAnimals] = useState(true)
  const [loadingVaccinations, setLoadingVaccinations] = useState(false)
  const [saving, setSaving] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [editingVaccinationId, setEditingVaccinationId] = useState(null)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [formData, setFormData] = useState(emptyForm)

  // Load owner's animals
  useEffect(() => {
    if (!token) {
      window.location.href = '/login'
      return
    }

    const loadAnimals = async () => {
      try {
        const response = await fetch(
          `${API}/animals`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        )

        if (!response.ok) {
          throw new Error('Unable to load your animals.')
        }

        const data = await response.json()
        setAnimals(data)

        if (data.length > 0) {
          const requestedAnimalExists = data.some(
            (animal) => String(animal.animalId) === animalIdFromUrl
          )

          if (animalIdFromUrl && requestedAnimalExists) {
            setSelectedAnimalId(animalIdFromUrl)
          } else {
            setSelectedAnimalId(String(data[0].animalId))
          }
        }
      } catch (err) {
        setError(err.message)
      } finally {
        setLoadingAnimals(false)
      }
    }

    loadAnimals()
  }, [token, animalIdFromUrl])

  // Load vaccinations for selected animal
useEffect(() => {
  if (!selectedAnimalId || !token) return

  const controller = new AbortController()

  const loadVaccinations = async () => {
    try {
      setLoadingVaccinations(true)
      setVaccinations([])
      setError('')

      const response = await fetch(
        `${API}/vaccinations/animal/${selectedAnimalId}`,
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
        window.location.href = '/login'
        return
      }

      if (response.status === 403) {
        throw new Error('Access denied to vaccination records.')
      }

      if (!response.ok) {
        throw new Error('Unable to load vaccination records.')
      }

      const data = await response.json()

      if (!Array.isArray(data)) {
        throw new Error('Invalid vaccination response.')
      }

      if (!controller.signal.aborted) {
        setVaccinations(data)
      }

    } catch (err) {
      if (!controller.signal.aborted) {
        setVaccinations([])
        setError(err.message)
      }
    } finally {
      if (!controller.signal.aborted) {
        setLoadingVaccinations(false)
      }
    }
  }

  loadVaccinations()

  return () => controller.abort()

}, [selectedAnimalId, token])

  const handleChange = (event) => {
    const { name, value } = event.target

    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }))
  }

  // Reset form
  const resetForm = () => {
    setFormData(emptyForm)
    setEditingVaccinationId(null)
    setShowForm(false)
    setError('')
  }

  // Open existing vaccination for editing
  const handleEdit = (vaccination) => {
    if (isClinical(vaccination)) return
    setEditingVaccinationId(vaccination.vaccinationId)

    setFormData({
      vaccineName: vaccination.vaccineName || '',
      doseNumber: String(vaccination.doseNumber || 1),
      administeredDate: vaccination.administeredDate || '',
      nextDueDate: vaccination.nextDueDate || '',
      status: vaccination.status || 'PENDING',
      notes: vaccination.notes || '',
    })

    setShowForm(true)
    setError('')
    setMessage('')

    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
const handleDelete = async (vaccinationId) => {
  const record = vaccinations.find(v => v.vaccinationId === vaccinationId)
  if (!record || isClinical(record)) return
  const confirmed = window.confirm(
    'Are you sure you want to delete this vaccination record?'
  )

  if (!confirmed) return

  try {
    setError('')
    setMessage('')

    const response = await fetch(
      `${API}/vaccinations/${vaccinationId}`,
      {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    )

    if (!response.ok) {
      throw new Error('Unable to delete vaccination record.')
    }

    setVaccinations((previous) =>
      previous.filter(
        (item) => item.vaccinationId !== vaccinationId
      )
    )

    setMessage('Vaccination deleted successfully!')
  } catch (err) {
    setError(err.message)
  }
}
  // Add or update vaccination
  const handleSubmit = async (event) => {
    event.preventDefault()

    if (saving || (editingVaccinationId !== null && !vaccinations.some(v => v.vaccinationId === editingVaccinationId && !isClinical(v)))) return
    setSaving(true)
    setError('')
    setMessage('')

    const isEditing = editingVaccinationId !== null

    try {
      const response = await fetch(
        isEditing
          ? `${API}/vaccinations/${editingVaccinationId}`
          : `${API}/vaccinations`,
        {
          method: isEditing ? 'PUT' : 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            animalId: Number(selectedAnimalId),
            vaccineName: formData.vaccineName,
            doseNumber: Number(formData.doseNumber),
            administeredDate: formData.administeredDate || null,
            nextDueDate: formData.nextDueDate || null,
            status: formData.status,
            notes: formData.notes,
          }),
        }
      )

      if (!response.ok) {
        const errorData = await response.text()
        throw new Error(errorData || 'Unable to save vaccination.')
      }

      setMessage(
        isEditing
          ? 'Vaccination updated successfully!'
          : 'Vaccination added successfully!'
      )

      setFormData(emptyForm)
      setEditingVaccinationId(null)
      setShowForm(false)

      // Reload records from backend
      const refreshResponse = await fetch(
        `${API}/vaccinations/animal/${selectedAnimalId}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      )

      if (!refreshResponse.ok) {
        throw new Error('Saved, but unable to refresh vaccination history.')
      }

      const updatedRecords = await refreshResponse.json()
      setVaccinations(updatedRecords)

    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }
const getVaccinationAlert = (nextDueDate) => {
  if (!nextDueDate) {
    return {
      label: 'Next dose date not specified',
      type: 'unknown',
    }
  }

  const dueDate = new Date(`${nextDueDate}T00:00:00`)

  if (Number.isNaN(dueDate.getTime())) {
    return {
      label: 'Invalid due date',
      type: 'unknown',
    }
  }

  const today = new Date()

  const todayUTC = Date.UTC(
    today.getFullYear(),
    today.getMonth(),
    today.getDate()
  )

  const dueUTC = Date.UTC(
    dueDate.getFullYear(),
    dueDate.getMonth(),
    dueDate.getDate()
  )

  const difference = Math.round(
    (dueUTC - todayUTC) / 86400000
  )

  if (difference < 0) {
    return {
      label: `Next dose overdue by ${Math.abs(difference)} day(s)`,
      type: 'overdue',
    }
  }

  if (difference === 0) {
    return {
      label: 'Next dose due today',
      type: 'today',
    }
  }

  if (difference <= 7) {
    return {
      label: `Next dose due in ${difference} day(s)`,
      type: 'soon',
    }
  }

  return {
    label: 'Next dose upcoming',
    type: 'upcoming',
  }
}
  const selectedAnimal = animals.find(
    (animal) => String(animal.animalId) === selectedAnimalId
  )
  const alertSummary = vaccinations.reduce(
  (summary, vaccination) => {
    const type = getVaccinationAlert(vaccination.nextDueDate).type

    if (type === 'overdue') summary.overdue++
    if (type === 'today') summary.today++
    if (type === 'soon') summary.soon++

    return summary
  },
  { overdue: 0, today: 0, soon: 0 }
)
  return (
    <div className="animals-page vaccination-page">
  <header className="animals-header">
    <div>
      <Link to="/dashboard" className="auth-logo">
        Animal<span>360</span>
      </Link>

      <span className="eyebrow">
        PREVENTIVE HEALTHCARE
      </span>

      <h1>Vaccinations</h1>

      <p>
        Keep track of every important vaccine and due date.
      </p>
    </div>

    <Link to="/dashboard" className="animals-back-link">
      ← Dashboard
    </Link>
  </header>

  <section className="vaccination-summary-grid">
    <article className="vaccination-summary-card overdue">
      <span>Overdue</span>
      <h2>
        {loadingAnimals || loadingVaccinations
          ? '—'
          : error ? '—' : alertSummary.overdue}
      </h2>
    </article>

    <article className="vaccination-summary-card today">
      <span>Due Today</span>
      <h2>
        {loadingAnimals || loadingVaccinations
          ? '—'
          : error ? '—' : alertSummary.today}
      </h2>
    </article>

    <article className="vaccination-summary-card soon">
      <span>Due Soon</span>
      <h2>
        {loadingAnimals || loadingVaccinations
          ? '—'
          : error ? '—' : alertSummary.soon}
      </h2>
    </article>
  </section>

      <main className="animals-content">
        {loadingAnimals ? (
          <p className="animals-loading">Loading your animals...</p>
        ) : animals.length === 0 ? (
          <div className="animals-empty">
            <span>💉</span>
            <h3>No animals found</h3>
            <p>Add an animal profile before managing vaccinations.</p>

            <Link to="/animals" className="animals-add-button">
              Go to My Animals
            </Link>
          </div>
        ) : (
          <>
            <div className="animals-toolbar">
              <div>
                <h2>Vaccination history</h2>
                <p>
                  {selectedAnimal?.animalName || 'Your animal'}'s vaccination records
                </p>
              </div>

              <button
                type="button"
                className="auth-button animals-add-button"
                onClick={() => {
                  if (showForm) {
                    resetForm()
                  } else {
                    setFormData(emptyForm)
                    setEditingVaccinationId(null)
                    setShowForm(true)
                    setError('')
                    setMessage('')
                  }
                }}
              >
                {showForm ? 'Close form' : '+ Add vaccination'}
              </button>
            </div>

            <div className="animals-form-card">
              <label>Select animal</label>

              <select
                value={selectedAnimalId}
                onChange={(event) => {
                  resetForm()
                  setMessage('')
                  setSelectedAnimalId(event.target.value)
                }}
              >
                {animals.map((animal) => (
                  <option
                    key={animal.animalId}
                    value={animal.animalId}
                  >
                    {animal.animalName}
                  </option>
                ))}
              </select>
            </div>

            {message && (
              <p className="animals-success">{message}</p>
            )}

            {error && (
              <p className="animals-error">{error}</p>
            )}

            {showForm && (
              <section className="animals-form-card">
                <h2>
                  {editingVaccinationId
                    ? 'Edit vaccination record'
                    : 'Add vaccination record'}
                </h2>

                <p>
                  {editingVaccinationId
                    ? 'Update the vaccination details below.'
                    : 'Enter the vaccine details below.'}
                </p>

                <form onSubmit={handleSubmit}>
                  <label>Vaccine name *</label>

                  <input
                    name="vaccineName"
                    value={formData.vaccineName}
                    onChange={handleChange}
                    placeholder="e.g. Rabies"
                    required
                  />

                  <label>Dose number</label>

                  <input
                    type="number"
                    name="doseNumber"
                    min="1"
                    value={formData.doseNumber}
                    onChange={handleChange}
                    required
                  />

                  <label>Administered date</label>

                  <input
                    type="date"
                    name="administeredDate"
                    value={formData.administeredDate}
                    onChange={handleChange}
                  />

                  <label>Next due date</label>

                  <input
                    type="date"
                    name="nextDueDate"
                    value={formData.nextDueDate}
                    onChange={handleChange}
                  />

                  <label>Status</label>

                  <select
                    name="status"
                    value={formData.status}
                    onChange={handleChange}
                  >
                    <option value="PENDING">Pending</option>
                    <option value="COMPLETED">Completed</option>
                    <option value="OVERDUE">Overdue</option>
                  </select>

                  <label>Additional notes</label>

                  <textarea
                    name="notes"
                    value={formData.notes}
                    onChange={handleChange}
                    placeholder="Enter vaccination notes"
                  />

                  <button
                    className="auth-button"
                    type="submit"
                    disabled={saving}
                  >
                    {saving
                      ? 'Saving...'
                      : editingVaccinationId
                        ? 'Update vaccination'
                        : 'Save vaccination'}
                  </button>

                  {editingVaccinationId && (
                    <button
                      type="button"
                      className="auth-button"
                      onClick={resetForm}
                      style={{ marginTop: '10px' }}
                    >
                      Cancel editing
                    </button>
                  )}
                </form>
              </section>
            )}

            <section className="animals-grid">
              {loadingVaccinations ? (
                <p className="animals-loading">
                  Loading vaccination records...
                </p>
              ) : vaccinations.length === 0 ? (
                <div className="animals-empty">
                  <span>💉</span>
                  <h3>No vaccination records yet</h3>
                  <p>Your animal's vaccination history will appear here.</p>
                </div>
              ) : (
                vaccinations.map((vaccination) => (
                  <article
                    className="animal-profile-card"
                    key={vaccination.vaccinationId}
                  >
                    <span className="eyebrow">
                      {vaccination.status}
                    </span>
                    <span
  style={{
    display: 'inline-block',
    marginTop: '8px',
    padding: '5px 10px',
    borderRadius: '20px',
    backgroundColor:
  getVaccinationAlert(vaccination.nextDueDate).type === 'unknown'
    ? '#eeeeee'
    : getVaccinationAlert(vaccination.nextDueDate).type === 'overdue'
      ? '#fde8e7'
      : ['soon', 'today'].includes(
          getVaccinationAlert(vaccination.nextDueDate).type
        )
        ? '#fff1d6'
        : '#e7f2e6',

color:
  getVaccinationAlert(vaccination.nextDueDate).type === 'unknown'
    ? '#666666'
    : getVaccinationAlert(vaccination.nextDueDate).type === 'overdue'
      ? '#a94442'
      : ['soon', 'today'].includes(
          getVaccinationAlert(vaccination.nextDueDate).type
        )
        ? '#986515'
        : '#426b43',
  }}
>
  {getVaccinationAlert(vaccination.nextDueDate).label}
</span>
                    <h3>{vaccination.vaccineName}</h3>

                    <p>
                      Dose number: {vaccination.doseNumber || 'Not specified'}
                    </p>

                    <div
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'flex-start',
                        gap: '2px',
                        marginTop: '8px',
                      }}
                    >
                      <span style={{ margin: 0, lineHeight: '1.4' }}>
                        Administered: {formatDate(vaccination.administeredDate)}
                      </span>

                      <span style={{ margin: 0, lineHeight: '1.4' }}>
                        Next due: {formatDate(vaccination.nextDueDate)}
                      </span>
                    </div>

                    {vaccination.notes && (
                      <p>{vaccination.notes}</p>
                    )}

                    <small>
                      Vaccination ID: {vaccination.vaccinationId}
                    </small>

                    <p>{isClinical(vaccination) ? `Clinical record · Read-only · Veterinarian #${vaccination.administeredBy} · Appointment #${vaccination.appointmentId}` : "Personal record"}</p>
                    {!isClinical(vaccination) && <>
                    <button
                      type="button"
                      className="auth-button"
                      onClick={() => handleEdit(vaccination)}
                      style={{ marginTop: '12px' }}
                    >
                      Edit vaccination
                    </button>
                    
                    <button
                      type="button"
                      className="auth-button"
                      onClick={() => handleDelete(vaccination.vaccinationId)}
                      style={{
                        marginTop: '10px',
                        backgroundColor: '#a94442',
                      }}
                    >
                      Delete vaccination
                    </button>
                    </>}

                    
                  </article>
                ))
              )}
            </section>
          </>
        )}
      </main>
    </div>
  )
}

export default Vaccinations
