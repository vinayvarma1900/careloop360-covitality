import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { API } from '../config/api'
import '../App.css'

export default function SessionHandoff() {
  const navigate = useNavigate()
const [error, setError] = useState(() =>
  window.opener
    ? ''
    : 'Please open this workspace from the CareLoop portal.'
)

  useEffect(() => {
    const portalOrigin = 'http://localhost:3000'
    const opener = window.opener

    if (!opener) return

    const nonce = Array.from(
      crypto.getRandomValues(new Uint8Array(32)),
      byte => byte.toString(16).padStart(2, '0')
    ).join('')

    const controller = new AbortController()

    let accepted = false
    let finished = false

    function cleanup() {
      clearTimeout(timeout)
      clearTimeout(readyTimer)
      window.removeEventListener('message', receive)
      controller.abort()
    }

    function finish(success, message = '') {
      if (finished) return

      finished = true

      opener.postMessage({
        type: success
          ? 'CARELOOP_COMPLETE'
          : 'CARELOOP_ERROR',
        nonce
      }, portalOrigin)

      cleanup()
      window.opener = null

      if (success) {
        navigate('/dashboard', { replace: true })
      } else {
        setError(message)
      }
    }

    async function receive(event) {
      if (
        finished ||
        accepted ||
        event.origin !== portalOrigin ||
        event.source !== opener ||
        event.data?.type !== 'CARELOOP_HANDOFF' ||
        event.data.nonce !== nonce ||
        !/^[A-Za-z0-9_-]{43}$/.test(event.data.code || '')
      ) return

      accepted = true

      try {
        const response = await fetch(
          `${API}/auth/handoff/redeem`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({
              code: event.data.code
            }),
            cache: 'no-store',
            signal: controller.signal
          }
        )

        if (!response.ok) {
          throw new Error('Session expired or invalid.')
        }

        const data = await response.json()

        if (
          typeof data.token !== 'string' ||
          !data.token ||
          data.role !== 'OWNER'
        ) {
          throw new Error('Invalid animal owner session.')
        }

        if (finished || controller.signal.aborted) return

        const existingToken = localStorage.getItem('token')

        if (existingToken) {
          let existingUser

          try {
            existingUser = JSON.parse(
              localStorage.getItem('user') || '{}'
            )
          } catch {
            throw new Error(
              'Invalid existing session. Please sign out first.'
            )
          }

          if (
            !existingUser?.userId ||
            !data.userId ||
            String(existingUser.userId) !== String(data.userId)
          ) {
            throw new Error(
              'Another account is active in Animal360. Please sign out before connecting a different account.'
            )
          }
        }

        localStorage.setItem('token', data.token)

        localStorage.setItem('user', JSON.stringify({
          userId: data.userId,
          fullName: data.fullName,
          email: data.email,
          role: data.role
        }))

        finish(true)

      } catch (err) {
        if (!controller.signal.aborted) {
          finish(false, err.message)
        }
      }
    }

    window.addEventListener('message', receive)

    const timeout = setTimeout(() => {
      finish(false, 'Workspace connection timed out.')
    }, 30000)

    const readyTimer = setTimeout(() => {
      opener.postMessage({
        type: 'CARELOOP_READY',
        nonce
      }, portalOrigin)
    }, 0)

    return cleanup
  }, [navigate])

  return (
    <main className="auth-page">
      <div className="auth-card">
        <h1>Animal360</h1>

        <h2>CareLoop 360 AI</h2>

        {error ? (
          <>
            <p role="alert">{error}</p>

            <a href="http://localhost:3000">
              Return to CareLoop portal
            </a>

            <p>
              <Link to="/login">Sign in manually</Link>
            </p>
          </>
        ) : (
          <>
            <h3>Connecting your workspace...</h3>
            <p>Verifying your animal healthcare account.</p>
            <p>Please wait.</p>
          </>
        )}
      </div>
    </main>
  )
}