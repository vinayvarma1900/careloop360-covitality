import { API } from '../config/api'

import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import '../App.css'


function AdminAdoptionApplications() {
  const token = localStorage.getItem('token')
  const user = JSON.parse(localStorage.getItem('user') || '{}')

  const [applications, setApplications] = useState([])
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState('')

  
  const loadApplications = useCallback(async () => {
    try {
      const headers = {
        Authorization: `Bearer ${token}`,
      }

      const listingResponse = await fetch(`${API}/adoption-listings`, {
        headers,
      })

      if (!listingResponse.ok) {
        throw new Error(`Could not load listings (${listingResponse.status}).`)
      }

      const listingData = await listingResponse.json()

      const results = await Promise.all(
        listingData.map(async listing => {
          const response = await fetch(
            `${API}/adoption-applications/listing/${listing.listingId}`,
            { headers }
          )

          if (!response.ok) {
            throw new Error(`Could not load applications (${response.status}).`)
          }

          const data = await response.json()

          return data.map(application => ({
            ...application,
            listingName: listing.animalName,
            breed: listing.breed,
          }))
        })
      )

      setApplications(results.flat())
      setMessage('')
    } catch (error) {
      setMessage(error.message)
    } finally {
      setLoading(false)
    }
  }, [token])

 useEffect(() => {
  if (user.role !== 'ADMIN') return

  queueMicrotask(() => {
    loadApplications()
  })
}, [user.role, loadApplications])




  async function updateStatus(applicationId, status) {
    try {
      const response = await fetch(
        `${API}/adoption-applications/${applicationId}/status?status=${status}`,
        {
          method: 'PUT',
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      )

      if (!response.ok) {
        throw new Error(`Could not update application (${response.status}).`)
      }

      setMessage(`Application ${status.toLowerCase()} successfully.`)
      await loadApplications()
    } catch (error) {
      setMessage(error.message)
    }
  }

  if (user.role !== 'ADMIN') {
    return (
      <main className="page-container">
        <h2>Administrator access required</h2>
        <p>{message}</p>
        <Link to="/dashboard">Back to Dashboard</Link>
      </main>
    )
  }

  return (
    <main className="page-container">
      <h1>Adoption Applications</h1>
      <p>Review applications and manage adoption requests.</p>

      <Link to="/dashboard">← Dashboard</Link>

{user.role !== 'ADMIN'
  ? <p>Administrator access is required.</p>
  : message && <p role="status">{message}</p>}

      {loading ? (
        <p>Loading applications...</p>
      ) : applications.length === 0 ? (
        <p>No adoption applications found.</p>
      ) : (
        <div className="service-grid">
          {applications.map(application => (
            <article className="service-card" key={application.applicationId}>
              <h3>{application.listingName || 'Animal adoption'}</h3>
              <p>Breed: {application.breed || 'Not specified'}</p>
              <p>Application ID: {application.applicationId}</p>
              <p>Applicant ID: {application.applicantId}</p>
              <p>
                Applied: {application.appliedAt
                  ? new Date(application.appliedAt).toLocaleDateString('en-IN')
                  : 'Not available'}
              </p>
              <p>Message: {application.message || 'No message provided'}</p>
              <p>
                Status: <strong>{application.applicationStatus}</strong>
              </p>

              {application.applicationStatus === 'PENDING' && (
                <div className="hero-buttons">
                  <button
                    className="primary-button"
                    onClick={() => updateStatus(application.applicationId, 'APPROVED')}
                  >
                    Approve
                  </button>

                  <button
                    className="secondary-button"
                    onClick={() => updateStatus(application.applicationId, 'REJECTED')}
                  >
                    Reject
                  </button>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </main>
  )
}

export default AdminAdoptionApplications
