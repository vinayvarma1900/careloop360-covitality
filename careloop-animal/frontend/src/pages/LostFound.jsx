import { API } from '../config/api'

import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import '../App.css'


const initialForm = {
  speciesId: '',
  animalName: '',
  reportType: 'LOST',
  description: '',
  lastSeenLocation: '',
  contactNumber: '',
}

function LostFound() {
  const token = localStorage.getItem('token')

  const [reports, setReports] = useState([])
  const [myReports, setMyReports] = useState([])
  const [species, setSpecies] = useState([])
  const [activeTab, setActiveTab] = useState('LOST')
  const [speciesFilter, setSpeciesFilter] = useState('')
  const [form, setForm] = useState(initialForm)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  const loadData = useCallback(async () => {
    try {
      const headers = {
        Authorization: `Bearer ${token}`,
      }

      const responses = await Promise.all([
        fetch(`${API}/lost-found`, { headers }),
        fetch(`${API}/lost-found/mine`, { headers }),
        fetch(`${API}/species`, { headers }),
      ])

      if (responses.some(response => !response.ok)) {
        throw new Error('Unable to load Lost & Found data.')
      }

      const [reportData, myReportData, speciesData] =
        await Promise.all(
          responses.map(response => response.json())
        )

      setReports(reportData)
      setMyReports(myReportData)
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

  function handleChange(event) {
    const { name, value } = event.target

    setForm(current => ({
      ...current,
      [name]: value,
    }))
  }

  async function handleSubmit(event) {
    event.preventDefault()

    setSaving(true)
    setError('')
    setMessage('')

    try {
      const response = await fetch(`${API}/lost-found`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ...form,
          speciesId: Number(form.speciesId),
        }),
      })

      if (!response.ok) {
        throw new Error(
          `Unable to submit report (${response.status}).`
        )
      }

      setForm(initialForm)
      setMessage('Your report has been submitted successfully.')
      setActiveTab('MINE')

      await loadData()
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  async function updateStatus(reportId, status) {
    setError('')
    setMessage('')

    try {
      const response = await fetch(
        `${API}/lost-found/${reportId}/status?status=${status}`,
        {
          method: 'PUT',
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      )

      if (!response.ok) {
        throw new Error(
          `Unable to update report (${response.status}).`
        )
      }

      setMessage('Report status updated successfully.')
      await loadData()
    } catch (err) {
      setError(err.message)
    }
  }

  async function deleteReport(reportId) {
    if (!window.confirm('Are you sure you want to delete this report?')) {
      return
    }

    setError('')
    setMessage('')

    try {
      const response = await fetch(
        `${API}/lost-found/${reportId}`,
        {
          method: 'DELETE',
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      )

      if (!response.ok) {
        throw new Error(
          `Unable to delete report (${response.status}).`
        )
      }

      setMessage('Report deleted successfully.')
      await loadData()
    } catch (err) {
      setError(err.message)
    }
  }

  function getSpeciesName(speciesId) {
    const item = species.find(
      entry => Number(entry.speciesId) === Number(speciesId)
    )

    return item?.speciesName || item?.name || 'Unknown species'
  }

  function formatDate(value) {
    return value
      ? new Date(value).toLocaleDateString('en-IN')
      : 'Not available'
  }

  const visibleReports = (
    activeTab === 'MINE'
      ? myReports
      : reports.filter(report => report.reportType === activeTab)
  ).filter(report =>
    !speciesFilter ||
    String(report.speciesId) === speciesFilter
  )

  return (
    <main className="page-container">

      <span className="eyebrow">ANIMAL360 COMMUNITY</span>

      <h1>Lost & Found</h1>

      <p>
        Helping missing animals find their way back home.
      </p>

      <Link to="/dashboard" className="secondary-button">
        ← Dashboard
      </Link>

      <div
        className="hero-buttons"
        style={{ flexWrap: 'wrap', margin: '24px 0' }}
      >
        {[
          ['LOST', 'Lost Animals'],
          ['FOUND', 'Found Animals'],
          ['REPORT', 'Report an Animal'],
          ['MINE', 'My Reports'],
        ].map(([value, label]) => (
          <button
            key={value}
            className={
              activeTab === value
                ? 'primary-button'
                : 'secondary-button'
            }
            onClick={() => {
              setActiveTab(value)
              setSpeciesFilter('')
              setError('')
              setMessage('')
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {message && (
        <p role="status" style={{ color: '#52734d' }}>
          {message}
        </p>
      )}

      {error && (
        <p role="alert" style={{ color: '#b44343' }}>
          {error}
        </p>
      )}

      {activeTab === 'REPORT' ? (
        <section className="service-card">

          <h2>Submit a Lost or Found Report</h2>

          <form
            onSubmit={handleSubmit}
            style={{
              display: 'grid',
              gap: '14px',
              marginTop: '20px',
            }}
          >
            <label>Report type</label>

            <select
              name="reportType"
              value={form.reportType}
              onChange={handleChange}
              required
            >
              <option value="LOST">Lost animal</option>
              <option value="FOUND">Found animal</option>
            </select>

            <label>Animal species</label>

            <select
              name="speciesId"
              value={form.speciesId}
              onChange={handleChange}
              required
            >
              <option value="">Select species</option>

              {species.map(item => (
                <option
                  key={item.speciesId}
                  value={item.speciesId}
                >
                  {item.speciesName || item.name}
                </option>
              ))}
            </select>

            <label>Animal name (if known)</label>

            <input
              name="animalName"
              value={form.animalName}
              onChange={handleChange}
              placeholder="Animal name"
            />

            <label>Description</label>

            <textarea
              name="description"
              value={form.description}
              onChange={handleChange}
              placeholder="Colour, breed, collar or identifying features"
              rows={4}
              required
            />

            <label>Last seen or found location</label>

            <input
              name="lastSeenLocation"
              value={form.lastSeenLocation}
              onChange={handleChange}
              placeholder="Area, city or nearby landmark"
              required
            />

            <label>Contact number (optional)</label>

            <input
              type="tel"
              name="contactNumber"
              value={form.contactNumber}
              onChange={handleChange}
              placeholder="Contact number"
            />

            <small>
              Contact details will be visible to signed-in users.
              Only provide a number you agree to share.
            </small>

            <button
              type="submit"
              className="primary-button"
              disabled={saving}
            >
              {saving ? 'Submitting...' : 'Submit Report'}
            </button>
          </form>
        </section>
      ) : (
        <section>

          <h2>
            {activeTab === 'LOST'
              ? 'Missing Animals'
              : activeTab === 'FOUND'
                ? 'Found Animals'
                : 'My Lost & Found Reports'}
          </h2>

          <p>
            {activeTab === 'MINE'
              ? 'Manage your submitted reports.'
              : 'Help reconnect animals with their families.'}
          </p>

          <select
            value={speciesFilter}
            onChange={event =>
              setSpeciesFilter(event.target.value)
            }
            style={{ margin: '16px 0' }}
            aria-label="Filter by species"
          >
            <option value="">All species</option>

            {species.map(item => (
              <option
                key={item.speciesId}
                value={item.speciesId}
              >
                {item.speciesName || item.name}
              </option>
            ))}
          </select>

          {loading ? (
            <p>Loading reports...</p>
          ) : visibleReports.length === 0 ? (
            <p>No reports found.</p>
          ) : (
            <div className="service-grid">

              {visibleReports.map(report => (
                <article
                  className="service-card"
                  key={report.reportId}
                >
                  <span className="eyebrow">
                    {report.reportType} · {report.reportStatus}
                  </span>

                  <h3>
                    {report.animalName || 'Unknown animal'}
                  </h3>

                  <p>
                    Species: {getSpeciesName(report.speciesId)}
                  </p>

                  <p>{report.description}</p>

                  <p>
                    <strong>Location:</strong>{' '}
                    {report.lastSeenLocation}
                  </p>

                  <p>
                    <strong>Reported:</strong>{' '}
                    {formatDate(report.createdAt)}
                  </p>

                  <p>
                    <strong>Contact:</strong>{' '}
                    {report.contactNumber || 'Not provided'}
                  </p>

                  {activeTab === 'MINE' && (
                    <div
                      style={{
                        display: 'grid',
                        gap: '10px',
                        marginTop: '16px',
                      }}
                    >
                      <label>Update status</label>

                      <select
                        value={report.reportStatus}
                        onChange={event =>
                          updateStatus(
                            report.reportId,
                            event.target.value
                          )
                        }
                      >
                        <option value="ACTIVE">Active</option>
                        <option value="MATCHED">Matched</option>
                        <option value="REUNITED">Reunited</option>
                        <option value="CLOSED">Closed</option>
                      </select>

                      <button
                        className="secondary-button"
                        onClick={() =>
                          deleteReport(report.reportId)
                        }
                      >
                        Delete Report
                      </button>
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
      )}
    </main>
  )
}

export default LostFound
