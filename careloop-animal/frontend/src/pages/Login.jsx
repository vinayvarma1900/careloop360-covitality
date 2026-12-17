import { API } from '../config/api'
import { useState } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import '../App.css'

function Login() {
  const navigate = useNavigate()
  const location = useLocation()

  const [email, setEmail] = useState(
    location.state?.email || ''
  )

  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleLogin = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      const response = await fetch(
        `${API}/auth/login`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            email,
            password,
          }),
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(
          data.message ||
          data.error ||
          'Invalid email or password.'
        )
      }

      if (!data.token) {
        throw new Error(
          'Login response did not contain an authentication token.'
        )
      }

      // Store authenticated user details

      const loggedInUser = {
        userId: data.userId,
        fullName: data.fullName,
        email: data.email,
        role: data.role,
      }

      localStorage.setItem('token', data.token)

      localStorage.setItem(
        'user',
        JSON.stringify(loggedInUser)
      )

      // Role-based dashboard redirection

      switch (loggedInUser.role) {
        case 'ADMIN':
          navigate('/admin/dashboard', {
            replace: true,
          })
          break

        case 'VETERINARIAN':
          navigate('/vet/dashboard', {
            replace: true,
          })
          break

        case 'OWNER':
          navigate('/dashboard', {
            replace: true,
          })
          break

        default:
          localStorage.removeItem('token')
          localStorage.removeItem('user')

          throw new Error(
            'A dedicated dashboard for your account role is not available yet.'
          )
      }

    } catch (err) {
      setError(
        err.message === 'Failed to fetch'
          ? 'Cannot connect to the server. Please check whether the backend is running.'
          : err.message
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card">

        <Link to="/" className="auth-logo">
          Animal<span>360</span>
        </Link>

        <span className="eyebrow">
          WELCOME BACK
        </span>

        <h1>Good to see you again.</h1>

        <p className="auth-description">
          Sign in to continue caring for every companion.
        </p>

        {location.state?.registered && (
          <p
            style={{
              color: '#526b50',
              fontSize: '13px',
              marginBottom: '15px',
            }}
          >
            Account created successfully! Please log in.
          </p>
        )}

        <form onSubmit={handleLogin}>

          <label>Email address</label>

          <input
            type="email"
            placeholder="Enter your email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            required
          />

          <label>Password</label>

          <input
            type="password"
            placeholder="Enter your password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            required
          />

          {error && (
            <p
              style={{
                color: '#c0392b',
                fontSize: '13px',
                marginTop: '10px',
              }}
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            className="auth-button"
            disabled={loading}
          >
            {loading ? 'Signing in...' : 'Log in →'}
          </button>

        </form>

        <p className="auth-switch">
          Don't have an account?{' '}
          <Link to="/register">
            Create account
          </Link>
        </p>

        <Link to="/" className="back-home">
          ← Back to home
        </Link>

      </div>
    </div>
  )
}

export default Login