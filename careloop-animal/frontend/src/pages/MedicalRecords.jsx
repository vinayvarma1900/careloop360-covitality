import { API } from '../config/api'

import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import '../App.css'


function MedicalRecords() {
  const token = localStorage.getItem('token')
  const [searchParams] = useSearchParams()
  const animalIdFromUrl = searchParams.get('animalId')
  const recordIdFromUrl = searchParams.get('recordId')
  const [animals, setAnimals] = useState([])
const [selectedAnimalId, setSelectedAnimalId] = useState(
  animalIdFromUrl || ''
)
  const [records, setRecords] = useState([])
  const [loadingAnimals, setLoadingAnimals] = useState(true)
  const [loadingRecords, setLoadingRecords] = useState(false)
  const [saving, setSaving] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const [formData, setFormData] = useState({
    recordType: 'CONSULTATION',
    diagnosis: '',
    symptoms: '',
    treatment: '',
    notes: '',
    recordDate: '',
  })

  // Load the logged-in owner's animals
  useEffect(() => {
    if (!token) {
      window.location.href = '/login'
      return
    }

    const timer = setTimeout(async () => {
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
    }, 0)

    return () => clearTimeout(timer)
  }, [token, animalIdFromUrl])

  // Load records for the selected animal
  useEffect(() => {
    if (!selectedAnimalId || !token) return

    const timer = setTimeout(async () => {
      try {
        setLoadingRecords(true)
        setError('')

        const response = await fetch(
          `${API}/medical-records/animal/${selectedAnimalId}`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        )

        if (!response.ok) {
          throw new Error('Unable to load medical records.')
        }

        const data = await response.json()
        setRecords(data)
      } catch (err) {
        setError(err.message)
      } finally {
        setLoadingRecords(false)
      }
    }, 0)

    return () => clearTimeout(timer)
  }, [selectedAnimalId, token])

  const handleChange = (event) => {
    const { name, value } = event.target

    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }))
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setSaving(true)
    setError('')
    setMessage('')

    try {
      const response = await fetch(
        `${API}/medical-records`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            animalId: Number(selectedAnimalId),
            recordType: formData.recordType,
            diagnosis: formData.diagnosis,
            symptoms: formData.symptoms,
            treatment: formData.treatment,
            notes: formData.notes,
            recordDate: formData.recordDate || null,
          }),
        }
      )

      if (!response.ok) {
        const errorData = await response.text()
        throw new Error(errorData || 'Unable to save medical record.')
      }

      const newRecord = await response.json()

      setRecords((previous) => [...previous, newRecord])
      setMessage('Medical record added successfully!')

      setFormData({
        recordType: 'CONSULTATION',
        diagnosis: '',
        symptoms: '',
        treatment: '',
        notes: '',
        recordDate: '',
      })

      setShowForm(false)
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  const selectedAnimal = animals.find(
    (animal) => String(animal.animalId) === selectedAnimalId
  )

  return (
    <div className="animals-page">
      <header className="animals-header">
        <div>
          <Link to="/dashboard" className="auth-logo">
            Animal<span>360</span>
          </Link>
          <span className="eyebrow">HEALTH HISTORY</span>
          <h1>Medical Records</h1>
          <p>Every visit and treatment, kept in one place.</p>
        </div>

        <Link to="/dashboard" className="animals-back-link">
          ← Dashboard
        </Link>
      </header>

      <main className="animals-content">
        {loadingAnimals ? (
          <p className="animals-loading">Loading your animals...</p>
        ) : animals.length === 0 ? (
          <div className="animals-empty">
            <span>🐾</span>
            <h3>No animals found</h3>
            <p>Add an animal profile before creating medical records.</p>
            <Link to="/animals" className="animals-add-button">
              Go to My Animals
            </Link>
          </div>
        ) : (
          <>
            <div className="animals-toolbar">
              <div>
                <h2>Health history</h2>
                <p>
                  {selectedAnimal?.animalName || 'Your animal'}'s medical records
                </p>
              </div>

              <button
                className="auth-button animals-add-button"
                onClick={() => {
                  setShowForm(!showForm)
                  setError('')
                  setMessage('')
                }}
              >
                {showForm ? 'Close form' : '+ Add record'}
              </button>
            </div>

            <div className="animals-form-card">
              <label>Select animal</label>
              <select
                value={selectedAnimalId}
                disabled={saving}
                onChange={(event) => setSelectedAnimalId(event.target.value)}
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

            {message && <p className="animals-success">{message}</p>}
            {error && <p className="animals-error">{error}</p>}

            {showForm && (
              <section className="animals-form-card">
                <h2>Add medical record</h2>
                <p>Enter the details of the consultation or treatment.</p>

                <form onSubmit={handleSubmit}>
                  <label>Record type *</label>
                  <select
                    name="recordType"
                    value={formData.recordType}
                    onChange={handleChange}
                    required
                  >
                    <option value="CONSULTATION">Consultation</option>
                    <option value="DIAGNOSIS">Diagnosis</option>
                    <option value="TREATMENT">Treatment</option>
                    <option value="SURGERY">Surgery</option>
                    <option value="FOLLOW_UP">Follow-up</option>
                  </select>

                  <label>Diagnosis</label>
                  <textarea
                    name="diagnosis"
                    value={formData.diagnosis}
                    onChange={handleChange}
                    placeholder="Enter diagnosis"
                  />

                  <label>Symptoms</label>
                  <textarea
                    name="symptoms"
                    value={formData.symptoms}
                    onChange={handleChange}
                    placeholder="Describe symptoms"
                  />

                  <label>Treatment</label>
                  <textarea
                    name="treatment"
                    value={formData.treatment}
                    onChange={handleChange}
                    placeholder="Enter treatment details"
                  />

                  <label>Additional notes</label>
                  <textarea
                    name="notes"
                    value={formData.notes}
                    onChange={handleChange}
                    placeholder="Any additional information"
                  />

                  <label>Record date</label>
                  <input
                    type="date"
                    required
                    name="recordDate"
                    value={formData.recordDate}
                    onChange={handleChange}
                  />

                  <button
                    className="auth-button"
                    type="submit"
                    disabled={saving}
                  >
                    {saving ? 'Saving...' : 'Save record'}
                  </button>
                </form>
              </section>
            )}

            {recordIdFromUrl && <p><Link to={`/medical-records?animalId=${selectedAnimalId}`}>View all medical records</Link></p>}
            <section className="animals-grid">
              {loadingRecords ? (
                <p className="animals-loading">Loading medical records...</p>
              ) : records.length === 0 ? (
                <div className="animals-empty">
                  <span>🩺</span>
                  <h3>No medical records yet</h3>
                  <p>Medical visits and treatments will appear here.</p>
                </div>
              ) : (
                records.filter(record => !recordIdFromUrl || selectedAnimalId !== animalIdFromUrl || String(record.recordId) === recordIdFromUrl).map((record) => (
                  <article
                    className="animal-profile-card"
                    key={record.recordId}
                  >
                    <span className="eyebrow">
                      {record.recordType?.replace('_', ' ')}
                    </span>

                    <h3>
                      {record.diagnosis || record.recordType}
                    </h3>

                    <p>
                      {record.recordDate || 'Date not available'}
                    </p>

                    {record.symptoms && (
                      <p><strong>Symptoms:</strong> {record.symptoms}</p>
                    )}

                    {record.treatment && (
                      <p><strong>Treatment:</strong> {record.treatment}</p>
                    )}

                    {record.notes && (
                      <p><strong>Notes:</strong> {record.notes}</p>
                    )}

                    <small>Record ID: {record.recordId}</small>
                    {record.vetId != null && record.appointmentId != null && (
                      <p><Link className="secondary-button" to={`/prescriptions?animalId=${record.animalId}&recordId=${record.recordId}`}>View prescriptions →</Link></p>
                    )}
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

export default MedicalRecords
