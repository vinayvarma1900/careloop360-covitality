
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { API } from '../config/api'
import './AiAssistant.css'

const welcome = {
  role: 'assistant',
  text: 'Welcome to CareLoop 360 AI. I can provide general pet-care guidance and recall previously saved demo information when memory is enabled.'
}

const suggestions = [
  'Remember that my fictional demo pet prefers reminders at 7 PM and its reference code is CARE-158730.',
  'What is my fictional demo pet reminder time and reference code?',
  'Summarize my previously reported demo preferences.'
]

function expireSession() {
  localStorage.removeItem('token')
  localStorage.removeItem('user')
  window.location.href = '/login'
}

function AiAssistant() {
  const token = localStorage.getItem('token')
  const [animals, setAnimals] = useState([])
  const [animalId, setAnimalId] = useState('')
  const [profilesLoading, setProfilesLoading] = useState(true)
  const [profileError, setProfileError] = useState('')
  const [message, setMessage] = useState('')
  const [messages, setMessages] = useState([welcome])
  const [consent, setConsent] = useState(false)
  const [memoryEnabled, setMemoryEnabled] = useState(false)
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')

  const chatRef = useRef(null)
  const requestRef = useRef(null)

  useEffect(() => {
    if (!token) {
      expireSession()
      return
    }

    const controller = new AbortController()

    async function loadAnimals() {
      try {
        const response = await fetch(`${API}/animals`, {
          headers: {
            Authorization: `Bearer ${token}`
          },
          signal: controller.signal
        })

        if (response.status === 401) {
          expireSession()
          return
        }

        if (!response.ok) {
          throw new Error('Unable to load animal profiles.')
        }

        const data = await response.json()

        if (!Array.isArray(data)) {
          throw new Error('Invalid animal profile response.')
        }

        if (!controller.signal.aborted) {
          setAnimals(data)
        }
      } catch (err) {
        if (!controller.signal.aborted) {
          setProfileError(err.message)
        }
      } finally {
        if (!controller.signal.aborted) {
          setProfilesLoading(false)
        }
      }
    }

    loadAnimals()

    return () => {
      controller.abort()
      requestRef.current?.abort()
    }
  }, [token])

  useEffect(() => {
    if (chatRef.current) {
      chatRef.current.scrollTop = chatRef.current.scrollHeight
    }
  }, [messages, loading])

  function clearChat() {
    if (requestRef.current) return

    setMessages([welcome])
    setMessage('')
    setResult(null)
    setError('')
  }

  function changeAnimal(event) {
    if (requestRef.current) return

    setAnimalId(event.target.value)
    setConsent(false)
    setMemoryEnabled(false)
    clearChat()
  }

  function changeConsent(event) {
    if (requestRef.current) return

    const enabled = event.target.checked
    setConsent(enabled)

    if (!enabled) {
      setMemoryEnabled(false)
    }

    clearChat()
  }

  function changeMemory(event) {
    if (requestRef.current) return

    setMemoryEnabled(event.target.checked)
    clearChat()
  }

  async function sendMessage(action = 'chat') {
    if (requestRef.current || profilesLoading) return

    let text = message.trim()

    if (action === 'reflect' && !text) {
      text = 'Summarize my previously reported demo preferences.'
    }

    if (!text) return

    if (action === 'remember') {
      text = text.replace(/^remember that\s+/i, '').trim()
      text = `Remember that ${text}`
    }

    const isRetention = /^remember that\s/i.test(text)

    if ((isRetention || action === 'reflect') &&
        (!consent || !memoryEnabled)) {
      setError('Enable external processing and memory first.')
      return
    }

    if (isRetention && text.includes('?')) {
      setError('Use a statement rather than a question to save a memory.')
      return
    }

    if (text.length > 2000) {
      setError('Your message must not exceed 2000 characters.')
      return
    }

    if (!token || localStorage.getItem('token') !== token) {
      window.location.href = '/login'
      return
    }

    const controller = new AbortController()
    requestRef.current = controller

    setLoading(true)
    setError('')
    setResult(null)
    setMessage('')

    setMessages(previous => [
      ...previous,
      { role: 'user', text }
    ])

    try {
      const response = await fetch(`${API}/ai/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        signal: controller.signal,
        body: JSON.stringify({
          message: text,
          animalId: animalId ? Number(animalId) : null,
          externalConsent: consent,
          memoryEnabled: consent && memoryEnabled,
          reflect: action === 'reflect'
        })
      })

      if (controller.signal.aborted) return

      if (response.status === 401) {
        expireSession()
        return
      }

      if (response.status === 403) {
        throw new Error('Access denied for this account or animal.')
      }

      if (response.status === 404) {
        throw new Error('The selected animal profile was not found.')
      }

      if (!response.ok) {
        throw new Error(`Request failed (${response.status}).`)
      }

      const data = await response.json()

      if (controller.signal.aborted) return

      if (typeof data.reply !== 'string' || !data.reply.trim()) {
        throw new Error('The assistant returned an invalid response.')
      }

      const activity = {
        mode: data.mode || 'unknown',
        memories: Array.isArray(data.memories)
          ? data.memories.filter(item => typeof item === 'string')
          : [],
        retained: data.retained === true,
        reflection: typeof data.reflection === 'string'
          ? data.reflection
          : null,
        memoryStatus: data.memoryStatus || 'unknown'
      }

      setResult(activity)

      setMessages(previous => [
        ...previous,
        {
          role: 'assistant',
          text: data.reply,
          mode: activity.mode,
          emergency:
            activity.mode === 'emergency' ||
            data.reply.startsWith('EMERGENCY WARNING')
        }
      ])
    } catch (err) {
      if (!controller.signal.aborted) {
        setError(`${err.message} Please try again.`)
        setMessage(text)
      }
    } finally {
      if (requestRef.current === controller) {
        requestRef.current = null

        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }
  }

  const modeLabel = {
    live: 'Live AI',
    offline: 'Offline guidance',
    emergency: 'Emergency guidance',
    unknown: 'Unknown'
  }

  const statusLabel = {
    ok: 'Available',
    disabled: 'Disabled',
    'not-used': 'Not used',
    'consent-required': 'Consent required',
    'namespace-required': 'Configuration required',
    'recall-unavailable': 'Recall unavailable',
    'retain-unavailable': 'Save unavailable',
    'retain-unconfirmed': 'Save not confirmed',
    'reflection-unavailable': 'Reflection unavailable',
    'llm-unavailable': 'AI provider unavailable'
  }

  return (
    <main className="cl-ai">
      <nav className="cl-ai-nav">
        <Link to="/dashboard">Back to dashboard</Link>
        <span>ONE HEALTH / ANIMAL CARE</span>
      </nav>

      <header className="cl-ai-header">
        <div className="cl-ai-brand">
          <div className="cl-ai-logo">C+</div>
          <div>
            <span className="cl-ai-eyebrow">INTELLIGENT CARE</span>
            <h1>CareLoop 360 AI</h1>
            <p>Your memory-powered healthcare companion</p>
          </div>
        </div>

        <button
          className="cl-ai-secondary"
          onClick={clearChat}
          disabled={loading}
        >
          New chat
        </button>
      </header>

      <div className="cl-ai-notice">
        <strong>Hackathon demonstration</strong>
        <p>
          Use fictional information only. Do not enter real medical
          records, personal identifiers or confidential information.
          Live mode sends your message and relevant memory context
          to external AI services.
        </p>
      </div>

      <div className="cl-ai-grid">
        <section className="cl-ai-chat">
          <div className="cl-ai-profile">
            <label htmlFor="cl-animal">Animal profile</label>

            <select
              id="cl-animal"
              value={animalId}
              onChange={changeAnimal}
              disabled={loading || profilesLoading}
            >
              <option value="">General demo assistant</option>
              {animals.map(animal => (
                <option
                  key={animal.animalId}
                  value={animal.animalId}
                >
                  {animal.animalName}
                </option>
              ))}
            </select>

            {profilesLoading && <small>Loading profiles...</small>}

            {profileError && (
              <p role="alert">{profileError} General mode is available.</p>
            )}

            <small>
              Each profile has a separate backend memory scope.
              Switching profiles resets the visible conversation.
            </small>
          </div>

          <div className="cl-ai-suggestions">
            {suggestions.map((question, index) => (
              <button
                key={question}
                type="button"
                disabled={loading}
                onClick={() => setMessage(question)}
              >
                {['Save demo memory', 'Recall demo memory', 'Demo summary'][index]}
              </button>
            ))}
          </div>

          <div
            className="cl-ai-messages"
            ref={chatRef}
            role="log"
            aria-live="polite"
          >
            {messages.map((item, index) => (
              <article
                key={index}
                className={`cl-ai-message ${item.role} ${
                  item.emergency ? 'emergency' : ''
                }`}
              >
                <small>
                  {item.role === 'user'
                    ? 'You'
                    : `CareLoop AI${item.mode
                      ? ` / ${modeLabel[item.mode] || item.mode}`
                      : ''}`}
                </small>

                {item.emergency && (
                  <strong>Urgent veterinary attention</strong>
                )}

                <div>{item.text}</div>

                {item.emergency && (
                  <Link to="/vet-diagnostic">
                    View veterinary directory
                  </Link>
                )}
              </article>
            ))}

            {loading && (
              <p className="cl-ai-loading" role="status">
                Processing your request...
              </p>
            )}
          </div>

          {error && (
            <div className="cl-ai-error" role="alert">
              {error}
            </div>
          )}

          <form
            className="cl-ai-composer"
            onSubmit={event => {
              event.preventDefault()
              sendMessage()
            }}
          >
            <textarea
              value={message}
              onChange={event => setMessage(event.target.value)}
              placeholder="Ask CareLoop AI..."
              aria-label="Your message"
              maxLength={2000}
              disabled={loading}
              rows={3}
            />

            <div className="cl-ai-actions">
              <small>{message.length}/2000</small>

              <button
                type="button"
                className="cl-ai-secondary"
                disabled={
                  loading || profilesLoading ||
                  !consent || !memoryEnabled || !message.trim()
                }
                onClick={() => sendMessage('remember')}
              >
                Remember
              </button>

              <button
                type="submit"
                className="cl-ai-primary"
                disabled={
                  loading || profilesLoading || !message.trim()
                }
              >
                {loading ? 'Processing...' : 'Send'}
              </button>
            </div>
          </form>
        </section>

        <aside className="cl-ai-sidebar">
          <section className="cl-ai-panel">
            <span className="cl-ai-eyebrow">HINDSIGHT</span>
            <h2>Memory intelligence</h2>

            <label className="cl-ai-toggle">
              <span>
                <strong>External AI processing</strong>
                <small>Allow Groq and Hindsight processing</small>
              </span>
              <input
                type="checkbox"
                checked={consent}
                onChange={changeConsent}
                disabled={loading}
              />
            </label>

            <label className="cl-ai-toggle">
              <span>
                <strong>Persistent memory</strong>
                <small>Recall and explicitly save demo information</small>
              </span>
              <input
                type="checkbox"
                checked={memoryEnabled}
                onChange={changeMemory}
                disabled={!consent || loading}
              />
            </label>

            <p className="cl-ai-mode">
              {consent
                ? memoryEnabled
                  ? 'Requested mode: Live AI with memory'
                  : 'Requested mode: Live AI without memory'
                : 'Requested mode: Offline guidance'}
            </p>
          </section>

          <section className="cl-ai-panel">
            <h2>Memory activity</h2>

            <div className="cl-ai-metrics">
              <div>
                <strong>{result?.memories.length ?? '-'}</strong>
                <small>Recalled</small>
              </div>
              <div>
                <strong>
                  {result ? (result.retained ? 'Yes' : 'No') : '-'}
                </strong>
                <small>New memory saved</small>
              </div>
            </div>

            <dl className="cl-ai-details">
              <dt>Response mode</dt>
              <dd>
                {result
                  ? modeLabel[result.mode] || result.mode
                  : 'No request yet'}
              </dd>

              <dt>Memory status</dt>
              <dd>
                {result
                  ? statusLabel[result.memoryStatus] ||
                    result.memoryStatus
                  : 'Not requested'}
              </dd>
            </dl>

            <h3>Recalled context</h3>

            {result?.memories.length > 0 ? (
              <div className="cl-ai-memory-list">
                {result.memories.map((item, index) => (
                  <div key={index} className="cl-ai-memory">
                    <small>Memory {index + 1}</small>
                    <p>{item}</p>
                  </div>
                ))}
              </div>
            ) : (
              <p>No recalled memories in the latest response.</p>
            )}

            <small>
              Memories are unverified user reports, not clinical records.
            </small>
          </section>

          <section className="cl-ai-panel">
            <h2>Memory reflection</h2>
            <p>
              Request a summary of relevant previously reported
              preferences and follow-up context.
            </p>

            <button
              className="cl-ai-primary cl-ai-full"
              disabled={
                loading || profilesLoading ||
                !consent || !memoryEnabled
              }
              onClick={() => sendMessage('reflect')}
            >
              Reflect on memory
            </button>

            {result?.reflection && (
              <div className="cl-ai-reflection">
                {result.reflection}
              </div>
            )}
          </section>

          <p className="cl-ai-footnote">
            New chat clears the visible conversation only.
            It does not delete persistent Hindsight memories.
          </p>
        </aside>
      </div>

      <footer className="cl-ai-safety">
        <strong>Veterinary safety notice</strong>
        <p>
          General information only. This assistant cannot diagnose
          illnesses, prescribe medication or reliably detect every
          emergency. Contact a veterinarian immediately for urgent care.
        </p>
      </footer>
    </main>
  )
}

export default AiAssistant
