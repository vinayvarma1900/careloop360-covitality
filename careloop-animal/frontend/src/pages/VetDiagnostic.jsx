import { API } from '../config/api'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import '../App.css'
import './VetDiagnostic.css'


function VetDiagnostic() {
  const token = localStorage.getItem('token')

  const [clinics, setClinics] = useState([])
  const [veterinarians, setVeterinarians] = useState([])
  const [services, setServices] = useState([])
  const [loading, setLoading] = useState(true)
  const [errors, setErrors] = useState({})
  const [activeTab, setActiveTab] = useState('clinics')

  useEffect(() => {
    if (!token) {
      window.location.href = '/login'
      return
    }

    const controller = new AbortController()
    const loadDirectory = async () => {
      const endpoints = [
        ['clinics', 'clinics', setClinics],
        ['vets', 'veterinarians', setVeterinarians],
        ['diagnostics', 'diagnostic-services', setServices],
      ]
      await Promise.all(endpoints.map(async ([key, path, setter]) => {
        try {
          const response = await fetch(`${API}/${path}`, {
            headers: { Authorization: `Bearer ${token}` },
            signal: controller.signal,
          })
          if (!response.ok) throw new Error(`Unable to load ${path} (HTTP ${response.status}).`)
          const data = await response.json()
          if (!Array.isArray(data)) throw new Error('Invalid directory response.')
          if (!controller.signal.aborted) setter(data)
        } catch (err) {
          if (!controller.signal.aborted) {
            setErrors(previous => ({ ...previous, [key]: err.message }))
          }
        }
      }))
      if (!controller.signal.aborted) setLoading(false)
    }
    loadDirectory()
    return () => controller.abort()
  }, [token])

  return (
    <div className="animals-page vet-directory-page">
      <header className="animals-header">
        <div>
          <span className="eyebrow">ANIMAL360 HEALTHCARE</span>

          <h1>Vet & Diagnostic Connect</h1>

          <p>
            Find professional care for your animal companion.
          </p>
        </div>

        <Link to="/dashboard" className="secondary-button">
          ← Dashboard
        </Link>
      </header>

      <main className="animals-content">
        <p>Demonstration provider directory</p>

        <div className="hero-buttons directory-tabs">
          <button
            className={
              activeTab === 'clinics'
                ? 'primary-button'
                : 'secondary-button'
            }
            onClick={() => setActiveTab('clinics')}
          >
            Clinics
          </button>

          <button
            className={
              activeTab === 'vets'
                ? 'primary-button'
                : 'secondary-button'
            }
            onClick={() => setActiveTab('vets')}
          >
            Veterinarians
          </button>

          <button
            className={
              activeTab === 'diagnostics'
                ? 'primary-button'
                : 'secondary-button'
            }
            onClick={() => setActiveTab('diagnostics')}
          >
            Diagnostic Services
          </button>
        </div>

        {loading && <p>Loading healthcare providers...</p>}

        {errors[activeTab] && <p role="alert" className="error-message">{errors[activeTab]}</p>}

        {!loading && !errors[activeTab] && (
          <div className="animals-grid">
            {activeTab === 'clinics' &&
              clinics.map((clinic) => (
                <article
                  className="animal-profile-card"
                  key={clinic.clinicId}
                >
                  <div className="animal-card-icon">🏥</div>

                  <span className="eyebrow">DEMO CLINIC</span>

                  <h3>{clinic.clinicName}</h3>

                  <p>{clinic.address}</p>

                  <p>{clinic.city}, {clinic.state}</p>

                  <div className="animal-card-details">
                    <p>
                      <strong>Operating hours:</strong>{' '}
                      {clinic.openingTime?.slice(0, 5)}
                      {' - '}
                      {clinic.closingTime?.slice(0, 5)}
                    </p>

                    <p>
                      <strong>Phone:</strong>{' '}
                      {clinic.phone || 'Not available'}
                    </p>
                  </div>

                  <Link
                    to="/appointments"
                    className="primary-button"
                  >
                    Book a visit
                  </Link>
                </article>
              ))}

            {activeTab === 'vets' &&
              veterinarians.map((vet) => (
                <article
                  className="animal-profile-card"
                  key={vet.vetId}
                >
                  <div className="animal-card-icon">🩺</div>

                  <span className="eyebrow">DEMO PROFILE</span>

                  <h3>{vet.fullName}</h3>

                  <p>{vet.qualification}</p>

                  <div className="animal-card-details">
                    <p>
                      <strong>Specialization:</strong>{' '}
                      {vet.specialization}
                    </p>

                    <p>
                      <strong>Experience:</strong>{' '}
                      {vet.experienceYears} years
                    </p>
                  </div>

                  <Link
                    to="/appointments"
                    className="primary-button"
                  >
                    Book consultation
                  </Link>
                </article>
              ))}

            {activeTab === 'diagnostics' &&
              services.map((service) => (
                <article
                  className="animal-profile-card"
                  key={service.serviceId}
                >
                  <div className="animal-card-icon">🔬</div>

                  <span className="eyebrow">AVAILABLE</span>

                  <h3>{service.serviceName}</h3>

                  <p>{service.description}</p>

                  <div className="animal-card-details">
                    <p>
                      <strong>Clinic:</strong>{' '}
                      {clinics.find(
                        (clinic) =>
                          clinic.clinicId === service.clinicId
                      )?.clinicName || 'Not available'}
                    </p>

                    <p>
                      <strong>Price:</strong> ₹{service.price}
                    </p>
                  </div>

                  <Link
                    to="/appointments"
                    className="primary-button"
                  >
                    Book diagnostic test
                  </Link>
                </article>
              ))}

            {activeTab === 'clinics' && clinics.length === 0 && (
              <p>No clinics available.</p>
            )}

            {activeTab === 'vets' && veterinarians.length === 0 && (
              <p>No veterinarians available.</p>
            )}

            {activeTab === 'diagnostics' && services.length === 0 && (
              <p>No diagnostic services available.</p>
            )}
          </div>
        )}
      </main>
    </div>
  )
}

export default VetDiagnostic
