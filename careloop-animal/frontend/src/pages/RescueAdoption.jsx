import { API } from '../config/api'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import '../App.css'


function RescueAdoption() {
  const token = localStorage.getItem('token')
  const user = JSON.parse(localStorage.getItem('user') || '{}')
  const isOwner = user.role === 'OWNER'

  const [listings, setListings] = useState([])
  const [reports, setReports] = useState([])
  const [species, setSpecies] = useState([])
  const [applications, setApplications] = useState([])

  const [activeTab, setActiveTab] = useState('adoption')
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState('')
  const [applicationMessages, setApplicationMessages] = useState({})

  const [reportForm, setReportForm] = useState({
    speciesId: '',
    animalDescription: '',
    location: '',
    contactNumber: '',
    urgencyLevel: 'MEDIUM'
  })

  const headers = useMemo(() => ({
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json'
  }), [token])

  const loadData = useCallback(async () => {
    setLoading(true)
    setMessage('')

    try {
      const [
        listingResponse,
        reportResponse,
        speciesResponse,
        applicationResponse
      ] = await Promise.all([
        fetch(`${API}/adoption-listings`, { headers }),
        fetch(`${API}/rescue-reports/mine`, { headers }),
        fetch(`${API}/species`),
        fetch(`${API}/adoption-applications/mine`, { headers })
      ])

      const responses = [
        ['Adoption listings', listingResponse],
        ['My rescue reports', reportResponse],
        ['Species', speciesResponse],
        ['My adoption applications', applicationResponse]
      ]

      for (const [name, response] of responses) {
        if (!response.ok) {
          const details = await response.text()
          throw new Error(
            `${name} failed (${response.status}): ${details}`
          )
        }
      }

      const [
        listingData,
        reportData,
        speciesData,
        applicationData
      ] = await Promise.all([
        listingResponse.json(),
        reportResponse.json(),
        speciesResponse.json(),
        applicationResponse.json()
      ])

      setListings(Array.isArray(listingData) ? listingData : [])
      setReports(Array.isArray(reportData) ? reportData : [])
      setSpecies(Array.isArray(speciesData) ? speciesData : [])
      setApplications(Array.isArray(applicationData) ? applicationData : [])

    } catch (error) {
      console.error('Rescue and adoption loading error:', error)
      setMessage(error.message)
    } finally {
      setLoading(false)
    }
  }, [headers])

  useEffect(() => {
    if (!token) {
      window.location.href = '/login'
      return
    }

    const timeoutId = window.setTimeout(() => {
      void loadData()
    }, 0)

    return () => window.clearTimeout(timeoutId)
  }, [token, loadData])

  const handleApply = async (listingId) => {
    if (!isOwner) {
      setMessage('Please log in with an OWNER account to apply for adoption.')
      return
    }

    setMessage('')

    try {
      const response = await fetch(`${API}/adoption-applications`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          listingId: Number(listingId),
          message: applicationMessages[listingId] || ''
        })
      })

      const result = await response.text()

      if (!response.ok) {
        throw new Error(
          result || `Application failed (${response.status}).`
        )
      }

      setMessage('Your adoption application was submitted successfully.')

      setApplicationMessages(previous => ({
        ...previous,
        [listingId]: ''
      }))

      await loadData()

    } catch (error) {
      setMessage(error.message)
    }
  }

  const handleReportChange = (event) => {
    setReportForm(previous => ({
      ...previous,
      [event.target.name]: event.target.value
    }))
  }

  const handleReportSubmit = async (event) => {
    event.preventDefault()
    setMessage('')

    try {
      const response = await fetch(`${API}/rescue-reports`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          ...reportForm,
          speciesId: Number(reportForm.speciesId)
        })
      })

      const result = await response.text()

      if (!response.ok) {
        throw new Error(
          result || `Report submission failed (${response.status}).`
        )
      }

      setMessage('Rescue report submitted successfully.')

      setReportForm({
        speciesId: '',
        animalDescription: '',
        location: '',
        contactNumber: '',
        urgencyLevel: 'MEDIUM'
      })

      await loadData()
      setActiveTab('reports')

    } catch (error) {
      setMessage(error.message)
    }
  }

  const formatDate = (dateValue) => {
    if (!dateValue) return 'Date unavailable'

    const date = new Date(dateValue)

    if (Number.isNaN(date.getTime())) {
      return 'Date unavailable'
    }

    return date.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    })
  }

  return (
    <main className="page-container">
      <div className="page-header">
        <div>
          <p className="eyebrow">ANIMAL360 COMMUNITY</p>
          <h1>Rescue & Adoption</h1>
          <p>Every animal deserves safety, care and a loving home.</p>
        </div>

        <Link to="/dashboard" className="secondary-button">
          ← Dashboard
        </Link>
      </div>

      <div className="section-tabs">
        <button
          className={activeTab === 'adoption' ? 'active' : ''}
          onClick={() => setActiveTab('adoption')}
        >
          Find a Home
        </button>

        <button
          className={activeTab === 'rescue' ? 'active' : ''}
          onClick={() => setActiveTab('rescue')}
        >
          Report an Animal
        </button>

        <button
          className={activeTab === 'reports' ? 'active' : ''}
          onClick={() => setActiveTab('reports')}
        >
          My Reports
        </button>

        <button
          className={activeTab === 'applications' ? 'active' : ''}
          onClick={() => setActiveTab('applications')}
        >
          My Applications
        </button>
      </div>

      {message && (
        <div className="message-banner">
          {message}
        </div>
      )}

      {loading ? (
        <p>Loading community information...</p>
      ) : (
        <>
          {activeTab === 'adoption' && (
            <section>
              <div className="section-heading">
                <h2>Animals looking for homes</h2>
                <p>Meet your next companion.</p>
              </div>

              {listings.length === 0 ? (
                <p>No animals are currently listed for adoption.</p>
              ) : (
                <div className="animal-grid">
                  {listings.map(animal => (
                    <article
                      className="animal-card"
                      key={animal.listingId}
                    >
                      <div className="animal-card-content">
                        <span className="status-pill">
                          {animal.status}
                        </span>

                        <h3>{animal.animalName}</h3>
                        <p>{animal.breed || 'Breed not specified'}</p>
                        <p>{animal.ageDescription || 'Age not specified'}</p>
                        <p>{animal.gender || 'Gender not specified'}</p>
                        <p>{animal.location}</p>
                        <p>{animal.description}</p>

                        <p>
                          <strong>Health:</strong>{' '}
                          {animal.healthStatus || 'Not specified'}
                        </p>

                        <textarea
                          placeholder="Write a short message to the adoption team (optional)"
                          value={applicationMessages[animal.listingId] || ''}
                          onChange={event =>
                            setApplicationMessages(previous => ({
                              ...previous,
                              [animal.listingId]: event.target.value
                            }))
                          }
                        />

                        <button
                          className="primary-button"
                          disabled={!isOwner}
                          onClick={() => handleApply(animal.listingId)}
                        >
                          {isOwner
                            ? 'Apply for Adoption'
                            : 'OWNER account required'}
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          )}

          {activeTab === 'rescue' && (
            <section className="form-section">
              <h2>Report an animal needing help</h2>

              <p>
                Share the animal's details and location so the rescue team can respond.
              </p>

              <form
                onSubmit={handleReportSubmit}
                className="animal-form"
              >
                <label>Animal species</label>

                <select
                  name="speciesId"
                  value={reportForm.speciesId}
                  onChange={handleReportChange}
                  required
                >
                  <option value="">Select species</option>

                  {species.map(item => (
                    <option
                      key={item.speciesId}
                      value={item.speciesId}
                    >
                      {item.speciesName}
                    </option>
                  ))}
                </select>

                <label>Animal description</label>

                <textarea
                  name="animalDescription"
                  value={reportForm.animalDescription}
                  onChange={handleReportChange}
                  placeholder="Describe the animal and its condition"
                  required
                />

                <label>Location</label>

                <input
                  name="location"
                  value={reportForm.location}
                  onChange={handleReportChange}
                  placeholder="Area, city"
                  required
                />

                <label>Contact number</label>

                <input
                  name="contactNumber"
                  value={reportForm.contactNumber}
                  onChange={handleReportChange}
                  placeholder="Your contact number"
                />

                <label>Urgency level</label>

                <select
                  name="urgencyLevel"
                  value={reportForm.urgencyLevel}
                  onChange={handleReportChange}
                >
                  <option value="LOW">Low</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="HIGH">High</option>
                  <option value="CRITICAL">Critical</option>
                </select>

                <button
                  className="primary-button"
                  type="submit"
                >
                  Submit Rescue Report
                </button>
              </form>
            </section>
          )}

          {activeTab === 'reports' && (
            <section>
              <h2>My rescue reports</h2>

              {reports.length === 0 ? (
                <p>You haven't submitted any rescue reports yet.</p>
              ) : (
                <div className="animal-grid">
                  {reports.map(report => (
                    <article
                      className="animal-card"
                      key={report.rescueId}
                    >
                      <div className="animal-card-content">
                        <span className="status-pill">
                          {report.status}
                        </span>

                        <h3>Report #{report.rescueId}</h3>
                        <p>{report.animalDescription}</p>

                        <p>
                          <strong>Location:</strong> {report.location}
                        </p>

                        <p>
                          <strong>Urgency:</strong> {report.urgencyLevel}
                        </p>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          )}

          {activeTab === 'applications' && (
            <section>
              <div className="section-heading">
                <h2>My Adoption Applications</h2>
                <p>Track the adoption requests you have submitted.</p>
              </div>

              {!isOwner ? (
                <p>Please log in with an OWNER account to view your applications.</p>
              ) : applications.length === 0 ? (
                <p>You haven't submitted any adoption applications yet.</p>
              ) : (
                <div className="animal-grid">
                  {applications.map(application => {
                    const listing = listings.find(
                      item => Number(item.listingId) === Number(application.listingId)
                    )

                    return (
                      <article
                        className="animal-card"
                        key={application.applicationId}
                      >
                        <div className="animal-card-content">
                          <span className="status-pill">
                            {application.applicationStatus || 'PENDING'}
                          </span>

                          <h3>
                            {listing?.animalName || `Listing #${application.listingId}`}
                          </h3>

                          <p>
                            <strong>Application ID:</strong>{' '}
                            {application.applicationId}
                          </p>

                          <p>
                            <strong>Breed:</strong>{' '}
                            {listing?.breed || 'Not available'}
                          </p>

                          <p>
                            <strong>Applied on:</strong>{' '}
                            {formatDate(application.appliedAt)}
                          </p>

                          <p>
                            <strong>Message:</strong>{' '}
                            {application.message || 'No message provided'}
                          </p>
                        </div>
                      </article>
                    )
                  })}
                </div>
              )}
            </section>
          )}
        </>
      )}
    </main>
  )
}

export default RescueAdoption
