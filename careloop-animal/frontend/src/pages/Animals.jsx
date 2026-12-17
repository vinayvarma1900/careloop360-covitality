import { API } from '../config/api'

import { useEffect, useState, useCallback } from 'react'
import { Link } from 'react-router-dom'
import '../App.css'
function Animals() {
  const token = localStorage.getItem('token')

  const [animals, setAnimals] = useState([])
  const [species, setSpecies] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [showForm, setShowForm] = useState(false)

  const [formData, setFormData] = useState({
    animalName: '',
    speciesId: '',
    breed: '',
    dateOfBirth: '',
    gender: 'UNKNOWN',
  })

  const loadData = useCallback(async () => {
    try {
      setLoading(true)
      setError('')

      const [animalResponse, speciesResponse] = await Promise.all([
        fetch(`${API}/animals`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
        fetch(`${API}/species`),
      ])

      if (animalResponse.status === 401 || animalResponse.status === 403) {
        throw new Error('Your session has expired. Please log in again.')
      }

      if (!animalResponse.ok || !speciesResponse.ok) {
        throw new Error('Unable to load animal information.')
      }

      const animalData = await animalResponse.json()
      const speciesData = await speciesResponse.json()

      setAnimals(animalData)
      setSpecies(speciesData)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [token])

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
      const user = JSON.parse(localStorage.getItem('user') || '{}')

const response = await fetch(`${API}/animals`, {
  method: 'POST',
  headers: {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({
    ...formData,
    ownerId: user.userId,
    speciesId: Number(formData.speciesId),
    dateOfBirth: formData.dateOfBirth || null,
  }),
})

      if (!response.ok) {
        const errorData = await response.text()
        throw new Error(errorData || 'Unable to save animal.')
      }

      const newAnimal = await response.json()

      setAnimals((previous) => [...previous, newAnimal])
      setMessage(`${newAnimal.animalName} was added successfully!`)
      setFormData({
        animalName: '',
        speciesId: '',
        breed: '',
        dateOfBirth: '',
        gender: 'UNKNOWN',
      })
      setShowForm(false)
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="animals-page">
      <header className="animals-header">
        <div>
          <Link to="/dashboard" className="auth-logo">
            Animal<span>360</span>
          </Link>
          <span className="eyebrow">YOUR COMPANIONS</span>
          <h1>My Animals</h1>
          <p>Every little companion deserves thoughtful care.</p>
        </div>

        <Link to="/dashboard" className="animals-back-link">
          ← Dashboard
        </Link>
      </header>

      <main className="animals-content">
        <div className="animals-toolbar">
          <div>
            <h2>Your animal profiles</h2>
            <p>{animals.length} registered {animals.length === 1 ? 'animal' : 'animals'}</p>
          </div>

          <button
            className="auth-button animals-add-button"
            onClick={() => {
              setShowForm(!showForm)
              setMessage('')
              setError('')
            }}
          >
            {showForm ? 'Close form' : '+ Add animal'}
          </button>
        </div>

        {message && <p className="animals-success">{message}</p>}
        {error && <p className="animals-error">{error}</p>}

        {showForm && (
          <section className="animals-form-card">
            <h2>Add a new companion</h2>
            <p>Enter your animal's basic details below.</p>

            <form onSubmit={handleSubmit}>
              <label>Animal name *</label>
              <input
                name="animalName"
                value={formData.animalName}
                onChange={handleChange}
                placeholder="e.g. Bruno"
                required
              />

              <label>Species *</label>
              <select
                name="speciesId"
                value={formData.speciesId}
                onChange={handleChange}
                required
              >
                <option value="">Select species</option>
                {species.map((item) => (
                  <option key={item.speciesId} value={item.speciesId}>
                    {item.speciesName}
                  </option>
                ))}
              </select>

              <label>Breed</label>
              <input
                name="breed"
                value={formData.breed}
                onChange={handleChange}
                placeholder="e.g. Labrador"
              />

              <label>Date of birth</label>
              <input
                type="date"
                name="dateOfBirth"
                value={formData.dateOfBirth}
                onChange={handleChange}
              />

              <label>Gender</label>
              <select
                name="gender"
                value={formData.gender}
                onChange={handleChange}
              >
                <option value="UNKNOWN">Unknown</option>
                <option value="MALE">Male</option>
                <option value="FEMALE">Female</option>
              </select>

              <button className="auth-button" type="submit" disabled={saving}>
                {saving ? 'Saving...' : 'Save animal'}
              </button>
            </form>
          </section>
        )}

        {loading ? (
          <p className="animals-loading">Loading your animals...</p>
        ) : animals.length === 0 ? (
          <div className="animals-empty">
            <span>🐾</span>
            <h3>No animal profiles yet</h3>
            <p>Add your first companion to begin their healthcare journey.</p>
          </div>
        ) : (
          <div className="animals-grid">
            {animals.map((animal) => {
              const animalSpecies = species.find(
                (item) => item.speciesId === animal.speciesId
              )

              return (
                <article className="animal-profile-card" key={animal.animalId}>
                  <div className="animal-card-icon">🐾</div>
                  <span className="eyebrow">
                    {animalSpecies?.speciesName || 'PET'}
                  </span>
                  <h3>{animal.animalName}</h3>
                  <p>{animal.breed || 'Breed not specified'}</p>
                  <div className="animal-card-details">
                    <span>{animal.gender || 'UNKNOWN'}</span>
                    <span>
                      {animal.dateOfBirth || 'Date of birth not added'}
                    </span>
                  </div>
                  <small>Animal ID: {animal.animalId}</small>
                </article>
              )
            })}
          </div>
        )}
      </main>
    </div>
  )
}

export default Animals
