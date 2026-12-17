import { API } from '../config/api'
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import '../App.css'


const metrics = [
  { key: 'totalUsers', label: 'Registered Users', icon: '👥' },
  { key: 'totalAnimals', label: 'Registered Animals', icon: '🐾' },
  { key: 'totalAppointments', label: 'Appointments', icon: '📅' },
  { key: 'totalMedicalRecords', label: 'Medical Records', icon: '📋' },
  { key: 'totalVaccinations', label: 'Vaccinations', icon: '💉' },
  { key: 'totalClinics', label: 'Veterinary Clinics', icon: '🏥' },
  { key: 'totalVeterinarians', label: 'Veterinarians', icon: '🩺' },
  { key: 'totalRescueReports', label: 'Rescue Reports', icon: '🤝' },
  { key: 'totalAdoptionListings', label: 'Adoption Listings', icon: '🏡' },
  { key: 'totalAdoptionApplications', label: 'Adoption Applications', icon: '❤️' },
  { key: 'totalLostFoundReports', label: 'Lost & Found Reports', icon: '🔍' },
  { key: 'totalPharmacies', label: 'Pharmacies', icon: '💊' },
  { key: 'totalPharmacyProducts', label: 'Pharmacy Products', icon: '📦' },
  { key: 'totalPharmacyOrders', label: 'Pharmacy Orders', icon: '🛒' },
]

function AdminDashboard() {
  const navigate = useNavigate()
  const token = localStorage.getItem('token')
  const user = JSON.parse(localStorage.getItem('user') || '{}')
  const role = user.role

  const [statistics, setStatistics] = useState(null)
  const [users, setUsers] = useState([])
  const [activeTab, setActiveTab] = useState('overview')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState('ALL')
  const [refreshKey, setRefreshKey] = useState(0)

  useEffect(() => {
    if (!token || role !== 'ADMIN') return

    const controller = new AbortController()

    const loadDashboard = async () => {
      setLoading(true)
      setError('')

      try {
        const headers = {
          Authorization: `Bearer ${token}`,
        }

        const [statsResponse, usersResponse] = await Promise.all([
          fetch(`${API}/admin/dashboard/statistics`, {
            headers,
            signal: controller.signal,
          }),
          fetch(`${API}/admin/users`, {
            headers,
            signal: controller.signal,
          }),
        ])

        if (!statsResponse.ok || !usersResponse.ok) {
          throw new Error(
            `Unable to load admin data (${!statsResponse.ok
              ? statsResponse.status
              : usersResponse.status})`
          )
        }

        const statsData = await statsResponse.json()
        const usersData = await usersResponse.json()

        setStatistics(statsData)
        setUsers(usersData)
      } catch (err) {
        if (err.name !== 'AbortError') {
          setError(err.message)
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }

    loadDashboard()

    return () => controller.abort()
  }, [token, role, refreshKey])

  const handleLogout = () => {
    localStorage.removeItem('token')
    localStorage.removeItem('user')
    navigate('/login')
  }

  const roles = [...new Set(users.map(item => item.role))]

  const filteredUsers = users.filter(item => {
    const query = search.toLowerCase().trim()

    const matchesSearch =
      (item.fullName || '').toLowerCase().includes(query) ||
      (item.email || '').toLowerCase().includes(query)

    const matchesRole =
      roleFilter === 'ALL' || item.role === roleFilter

    return matchesSearch && matchesRole
  })

  const roleDistribution = roles.map(item => ({
    role: item,
    count: users.filter(account => account.role === item).length,
  }))

  if (!token || role !== 'ADMIN') {
    return (
      <main className="animals-page">
        <div className="animals-form-card">
          <span className="eyebrow">RESTRICTED ACCESS</span>
          <h1>Administrator access required</h1>
          <p>This page is available only to authorized administrators.</p>

          <Link
            to={token ? '/dashboard' : '/login'}
            className="secondary-button"
          >
            {token ? 'Return to Dashboard' : 'Log in'}
          </Link>
        </div>
      </main>
    )
  }

  return (
    <div className="dashboard-page admin-dashboard">

      <aside className="dashboard-sidebar">

        <div className="admin-brand">
          <h2>Animal360</h2>
          <span>Administration</span>
        </div>

        <nav className="dashboard-nav">

          <button
            className={`dashboard-nav-item admin-nav-button ${
              activeTab === 'overview' ? 'admin-nav-active' : ''
            }`}
            onClick={() => setActiveTab('overview')}
          >
            ◈ Platform Overview
          </button>

          <button
            className={`dashboard-nav-item admin-nav-button ${
              activeTab === 'users' ? 'admin-nav-active' : ''
            }`}
            onClick={() => setActiveTab('users')}
          >
            👥 User Management
          </button>

          <Link
            to="/admin/adoption-applications"
            className="dashboard-nav-item"
          >
            🐾 Adoption Applications
          </Link>

          <Link
            to="/dashboard"
            className="dashboard-nav-item"
          >
            ← Main Dashboard
          </Link>

        </nav>

        <button
          className="secondary-button"
          onClick={handleLogout}
        >
          Log out
        </button>

      </aside>

      <main className="dashboard-main admin-main">

        <header className="admin-header">
          <div>
            <span className="eyebrow">
              PLATFORM ADMINISTRATION
            </span>

            <h1>
              {activeTab === 'overview'
                ? 'Platform Overview'
                : 'User Management'}
            </h1>

            <p>
              Monitor and manage the Animal360 platform.
            </p>
          </div>

          <button
            className="secondary-button"
            disabled={loading}
            onClick={() => setRefreshKey(previous => previous + 1)}
          >
            Refresh data
          </button>
        </header>

        {loading && <p>Loading platform data...</p>}

        {error && (
          <p className="admin-error" role="alert">
            {error}
          </p>
        )}

        {!loading && !error && activeTab === 'overview' && statistics && (
          <>

            <section className="admin-welcome">
              <span className="eyebrow">ADMIN WORKSPACE</span>
              <h2>Welcome, {user.fullName || 'Administrator'}</h2>
              <p>
                A connected overview of Animal360's healthcare,
                community and service network.
              </p>
            </section>

            <section className="admin-metrics-grid">
              {metrics.map(metric => (
                <article
                  className="admin-metric-card"
                  key={metric.key}
                >
                  <span className="admin-metric-icon">
                    {metric.icon}
                  </span>

                  <h2>
                    {statistics[metric.key] ?? 0}
                  </h2>

                  <p>{metric.label}</p>
                </article>
              ))}
            </section>

            <section className="admin-panel">
              <h2>User Distribution</h2>
              <p>Registered accounts by platform role.</p>

              {roleDistribution.map(item => (
                <div
                  className="admin-role-row"
                  key={item.role}
                >
                  <div className="admin-role-label">
                    <span>
                      {item.role.replaceAll('_', ' ')}
                    </span>
                    <strong>{item.count}</strong>
                  </div>

                  <div className="admin-progress-track">
                    <div
                      className="admin-progress-fill"
                      style={{
                        width: `${users.length
                          ? (item.count / users.length) * 100
                          : 0}%`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </section>

          </>
        )}

        {!loading && !error && activeTab === 'users' && (
          <section className="admin-panel">

            <h2>Registered Users</h2>

            <p>
              {filteredUsers.length} of {users.length} accounts
            </p>

            <div className="admin-filters">

              <input
                type="search"
                placeholder="Search by name or email"
                aria-label="Search users"
                value={search}
                onChange={event => setSearch(event.target.value)}
              />

              <select
                aria-label="Filter users by role"
                value={roleFilter}
                onChange={event => setRoleFilter(event.target.value)}
              >
                <option value="ALL">All roles</option>

                {roles.map(item => (
                  <option key={item} value={item}>
                    {item.replaceAll('_', ' ')}
                  </option>
                ))}
              </select>

            </div>

            <div className="admin-table-wrapper">

              <table className="admin-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Full Name</th>
                    <th>Email</th>
                    <th>Role</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredUsers.map(item => (
                    <tr key={item.userId}>
                      <td>{item.userId}</td>
                      <td>{item.fullName}</td>
                      <td>{item.email}</td>
                      <td>
                        <span className="admin-role-badge">
                          {item.role.replaceAll('_', ' ')}
                        </span>
                      </td>
                    </tr>
                  ))}

                  {filteredUsers.length === 0 && (
                    <tr>
                      <td colSpan={4}>No matching users found.</td>
                    </tr>
                  )}
                </tbody>
              </table>

            </div>

          </section>
        )}

      </main>

    </div>
  )
}

export default AdminDashboard