import { API } from '../config/api'

import { useEffect, useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import '../App.css'


function Dashboard() {
  const navigate = useNavigate()

  const user = JSON.parse(localStorage.getItem('user') || '{}')
  const token = localStorage.getItem('token')

  const [animals, setAnimals] = useState([])
  const [appointments, setAppointments] = useState([])
  const [medicalRecords, setMedicalRecords] = useState([])
  const [vaccinationAlerts, setVaccinationAlerts] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const fetchAnimals = async () => {
      if (!token) {
        navigate('/login')
        return
      }

      try {
        const response = await fetch(
          `${API}/animals`,
          {
            method: 'GET',
            headers: {
              Authorization: `Bearer ${token}`,
              'Content-Type': 'application/json',
            },
          }
        )

        if (response.status === 401 || response.status === 403) {
          setError('Your session may have expired. Please log in again.')
          return
        }

        if (!response.ok) {
          throw new Error('Unable to load your animals.')
        }

        const data = await response.json()
        setAnimals(data)

        const [appointmentResults, medicalRecordResults] =
          await Promise.all([
            Promise.all(
              data.map(async (animal) => {
                const response = await fetch(
                  `${API}/appointments/animal/${animal.animalId}`,
                  {
                    headers: {
                      Authorization: `Bearer ${token}`,
                    },
                  }
                )

                if (!response.ok) {
                  throw new Error('Unable to load appointments.')
                }

                const records = await response.json()

                return records.map((record) => ({
                  ...record,
                  animalName: animal.animalName,
                }))
              })
            ),

            Promise.all(
              data.map(async (animal) => {
                const response = await fetch(
                  `${API}/medical-records/animal/${animal.animalId}`,
                  {
                    headers: {
                      Authorization: `Bearer ${token}`,
                    },
                  }
                )

                if (!response.ok) {
                  throw new Error('Unable to load medical records.')
                }

                return await response.json()
              })
            ),
          ])

        setAppointments(appointmentResults.flat())
        setMedicalRecords(medicalRecordResults.flat())

        const vaccinationResults = await Promise.all(
          data.map(async (animal) => {
            const vaccinationResponse = await fetch(
              `${API}/vaccinations/animal/${animal.animalId}`,
              {
                headers: {
                  Authorization: `Bearer ${token}`,
                  'Content-Type': 'application/json',
                },
              }
            )

            if (!vaccinationResponse.ok) return []

            const records = await vaccinationResponse.json()

            return records.map((record) => ({
              ...record,
              animalName: animal.animalName,
            }))
          })
        )

        const allVaccinations = vaccinationResults.flat()

        const today = new Date()
        today.setHours(0, 0, 0, 0)

        const alerts = allVaccinations.filter((vaccination) => {
          if (!vaccination.nextDueDate) return false

          const dueDate = new Date(
            vaccination.nextDueDate + 'T00:00:00'
          )

          const daysLeft = Math.ceil(
            (dueDate - today) / (1000 * 60 * 60 * 24)
          )

          return daysLeft <= 7
        })

        setVaccinationAlerts(alerts)

      } catch (err) {
        setError(err.message || 'Something went wrong.')
      } finally {
        setLoading(false)
      }
    }

    fetchAnimals()
  }, [token, navigate])

  const handleLogout = () => {
    localStorage.removeItem('token')
    localStorage.removeItem('user')
    navigate('/login')
  }

  const upcomingAppointments = appointments
    .filter((appointment) => {
      const appointmentDateTime = new Date(
        `${appointment.appointmentDate}T${appointment.appointmentTime}`
      )

      return (
        ['PENDING', 'CONFIRMED'].includes(appointment.status) &&
        appointmentDateTime >= new Date()
      )
    })
    .sort((a, b) =>
      `${a.appointmentDate}T${a.appointmentTime}`.localeCompare(
        `${b.appointmentDate}T${b.appointmentTime}`
      )
    )
    .slice(0, 3)

  return (
    <div className="dashboard-page">

      {/* SIDEBAR */}

      <aside className="dashboard-sidebar">

        <Link to="/" className="auth-logo">
          Animal<span>360</span>
        </Link>

        <p className="dashboard-menu-label">MENU</p>

        <nav className="dashboard-nav">

          <a
            href="#overview"
            className="dashboard-nav-item active"
          >
            ◈ Overview
          </a>

          <a
            href="#animals"
            className="dashboard-nav-item"
          >
            🐾 My Animals
          </a>

          <Link
            to="/appointments"
            className="dashboard-nav-item"
          >
            ▣ Appointments
          </Link>

          <a
            href="#health-passport"
            className="dashboard-nav-item"
          >
            ♧ Health Passport
          </a>

          <Link
            to="/medical-records"
            className="dashboard-nav-item"
          >
            ♡ Medical Records
          </Link>

          <Link to="/prescriptions" className="dashboard-nav-item">💊 Prescriptions</Link>

          <Link
            to="/ai-assistant"
            className="dashboard-nav-item"
          >
            ✦ AI Assistant
          </Link>

          <Link
            to="/rescue-adoption"
            className="dashboard-nav-item"
          >
            🐾 Rescue & Adoption
          </Link>

          <Link
            to="/lost-found"
            className="dashboard-nav-item"
          >
            🔍 Lost & Found
          </Link>

          <Link
            to="/vet-diagnostic"
            className="dashboard-nav-item"
          >
            🩺 Vet & Diagnostic Connect
          </Link>

          <Link
            to="/pet-pharmacy"
            className="dashboard-nav-item"
          >
            💊 Pet Pharmacy
          </Link>

          <Link
            to="/grooming-services"
            className="dashboard-nav-item"
          >
            ✂️ Grooming Services
          </Link>

          {user.role === 'ADMIN' && (
            <Link
              to="/admin/dashboard"
              className="dashboard-nav-item"
            >
              🛡️ Administration
            </Link>
          )}

          <Link
            to="/vet-diagnostic"
            className="dashboard-nav-item"
          >
            ✳ Healthcare Services
          </Link>

        </nav>

        <button
          className="dashboard-logout"
          onClick={handleLogout}
        >
          ↪ Log out
        </button>

      </aside>

      {/* MAIN DASHBOARD */}

      <main className="dashboard-main" id="overview">

        {/* HEADER */}

        <header className="dashboard-header">

          <div>
            <span className="eyebrow">
              YOUR ANIMAL360 SPACE
            </span>

            <h1>
              Welcome, {user.fullName || 'Animal Lover'}!
            </h1>

            <p>
              Here's an overview of your animal healthcare journey.
            </p>
          </div>

          <div className="dashboard-avatar">
            {user.fullName
              ? user.fullName.charAt(0).toUpperCase()
              : 'U'}
          </div>

        </header>

        {/* WELCOME SECTION */}

        <section className="dashboard-welcome">

          <div>

            <span>
              EVERY LIFE DESERVES BETTER CARE
            </span>

            <h2>
              Your animal's wellbeing starts here.
            </h2>

            <p>
              Keep track of health, discover services and manage
              your animal's care in one place.
            </p>

            <button
              onClick={() =>
                document
                  .getElementById('animals')
                  ?.scrollIntoView({
                    behavior: 'smooth',
                  })
              }
            >
              View my animals →
            </button>

          </div>

          <div className="dashboard-welcome-icon">
            🐾
          </div>

        </section>

        {/* DASHBOARD STATISTICS */}

        <section className="dashboard-stats">

          <article className="dashboard-stat-card">
            <span>🐕</span>
            <p>My Animals</p>
            <h2>{loading ? '...' : animals.length}</h2>
          </article>

          <article className="dashboard-stat-card">
            <span>📅</span>
            <p>Appointments</p>
            <h2>{appointments.length}</h2>
          </article>

          <article className="dashboard-stat-card">
            <span>♡</span>
            <p>Medical Records</p>
            <h2>{medicalRecords.length}</h2>
          </article>

        </section>

        {/* UPCOMING APPOINTMENTS */}

        <section className="dashboard-section">

          <div className="dashboard-section-heading">
            <div>
              <span className="eyebrow">
                SCHEDULED CARE
              </span>

              <h2>Upcoming Appointments</h2>
            </div>
          </div>

          {upcomingAppointments.length === 0 ? (
            <p>No upcoming appointments scheduled.</p>
          ) : (
            <div className="animal-list">

              {upcomingAppointments.map((appointment) => (
                <article
                  className="dashboard-stat-card"
                  key={appointment.appointmentId}
                >

                  <span className="eyebrow">
                    {appointment.status}
                  </span>

                  <h3>{appointment.animalName}</h3>

                  <p>
                    {appointment.appointmentType.replaceAll('_', ' ')}
                  </p>

                  <p>
                    Date: {appointment.appointmentDate}
                  </p>

                  <p>
                    Time: {appointment.appointmentTime.slice(0, 5)}
                  </p>

                </article>
              ))}

            </div>
          )}

          <Link
            to="/appointments"
            className="secondary-button"
          >
            View all appointments
          </Link>

        </section>

        {/* VACCINATION ALERTS */}

        <section className="dashboard-section">

          <div className="dashboard-section-heading">

            <div>
              <span className="eyebrow">
                PREVENTIVE HEALTHCARE
              </span>

              <h2>Vaccination Alerts</h2>
            </div>

            <Link to="/vaccinations">
              View all →
            </Link>

          </div>

          {vaccinationAlerts.length === 0 ? (

            <div className="dashboard-empty">

              <h3>You're all caught up!</h3>

              <p>
                No vaccinations are overdue or due within 7 days.
              </p>

            </div>

          ) : (

            <div className="animal-list">

              {vaccinationAlerts.map((alert) => {

                const today = new Date()
                today.setHours(0, 0, 0, 0)

                const dueDate = new Date(
                  alert.nextDueDate + 'T00:00:00'
                )

                const daysLeft = Math.ceil(
                  (dueDate - today) /
                  (1000 * 60 * 60 * 24)
                )

                return (
                  <article
                    className="dashboard-stat-card"
                    key={alert.vaccinationId}
                  >

                    <span>💉</span>

                    <h3>{alert.vaccineName}</h3>

                    <p>
                      Animal: {alert.animalName}
                    </p>

                    <p>
                      {daysLeft < 0
                        ? 'Overdue'
                        : daysLeft === 0
                          ? 'Due today'
                          : `Due in ${daysLeft} days`}
                    </p>

                    <p>
                      Due date: {alert.nextDueDate}
                    </p>

                  </article>
                )
              })}

            </div>

          )}

        </section>

        {/* MY ANIMALS */}

        <section
          className="dashboard-section"
          id="animals"
        >

          <div className="dashboard-section-heading">

            <div>

              <span className="eyebrow">
                YOUR COMPANIONS
              </span>

              <h2>My Animals</h2>

            </div>

            <Link
              to="/animals"
              className="primary-button"
            >
              Manage Animals →
            </Link>

          </div>

          {loading && (

            <div className="dashboard-empty">
              <p>Loading your animals...</p>
            </div>

          )}

          {!loading && error && (

            <div className="dashboard-empty">

              <h3>Unable to load animals</h3>

              <p>{error}</p>

            </div>

          )}

          {!loading && !error && animals.length === 0 && (

            <div className="dashboard-empty">

              <span>🐾</span>

              <h3>No animal profiles yet.</h3>

              <p>
                Add your first animal to start managing
                its healthcare.
              </p>

            </div>

          )}

          {!loading && !error && animals.length > 0 && (

            <div className="animal-list">

              {animals.map((animal) => (

                <article
                  className="dashboard-stat-card"
                  key={animal.animalId}
                >

                  <span>🐾</span>

                  <h3>{animal.animalName}</h3>

                  <p>
                    {animal.breed || 'Breed not specified'}
                  </p>

                  <p>
                    {animal.gender || 'Gender not specified'}
                  </p>

                </article>

              ))}

            </div>

          )}

        </section>

        {/* DIGITAL HEALTH PASSPORT */}

        <section
          className="dashboard-section"
          id="health-passport"
        >

          <div className="dashboard-section-heading">

            <div>

              <span className="eyebrow">
                DIGITAL HEALTH RECORD
              </span>

              <h2>My Animals' Health Passports</h2>

              <p>
                All your animal healthcare services in one place.
              </p>

            </div>

          </div>

          <div className="animal-list">

            {animals.map((animal) => (

              <article
                className="dashboard-stat-card"
                key={`passport-${animal.animalId}`}
              >

                <span>🐾</span>

                <h3>{animal.animalName}</h3>

                <p>
                  {animal.breed || 'Breed not specified'}
                </p>

                <div className="passport-links">
                  <Link to={`/prescriptions?animalId=${animal.animalId}`}>💊 Prescriptions</Link>

                  <Link
                    to={`/medical-records?animalId=${animal.animalId}`}
                  >
                    ♡ Medical Records
                  </Link>

                  <Link
                    to={`/vaccinations?animalId=${animal.animalId}`}
                  >
                    💉 Vaccinations
                  </Link>

                  <Link
                    to={`/appointments?animalId=${animal.animalId}`}
                  >
                    ▣ Appointments
                  </Link>

                  <Link
                    to={`/medical-documents?animalId=${animal.animalId}`}
                  >
                    📄 Documents
                  </Link>

                </div>

              </article>

            ))}

          </div>

        </section>

      </main>

    </div>
  )
}

export default Dashboard
