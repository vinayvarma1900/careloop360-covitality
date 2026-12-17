import OneHealthDashboard from './OneHealthDashboard'
import { useEffect, useState } from 'react'
import {
  HeartPulse, PawPrint, Brain, ShieldCheck,
  ArrowUpRight, Activity, Database, Globe2
} from 'lucide-react'
import './App.css'

const modules = [
  {
    name: 'Human Healthcare',
    description: 'Manage your health, appointments, medications, medical records and personalized AI assistance.',
    icon: HeartPulse,
    url: 'http://localhost:5174',
    health: '/human-api/health',
    database: 'SQLite',
    theme: 'human'
  },
  {
    name: 'Animal Healthcare',
    description: 'Manage animal health passports, vaccinations, veterinary appointments and intelligent pet care.',
    icon: PawPrint,
    url: 'http://localhost:5173',
    health: '/animal-api/health',
    database: 'PostgreSQL',
    theme: 'animal'
  }
]

function App() {
  const [status, setStatus] = useState({})

  useEffect(() => {
    const controller = new AbortController()

    async function checkServices() {
      await Promise.all(modules.map(async module => {
        try {
          const response = await fetch(module.health, {
            signal: controller.signal
          })

          if (!controller.signal.aborted) {
            setStatus(previous => ({
              ...previous,
              [module.theme]: response.ok
                ? 'Online'
                : 'Unavailable'
            }))
          }
        } catch {
          if (!controller.signal.aborted) {
            setStatus(previous => ({
              ...previous,
              [module.theme]: 'Unverified'
            }))
          }
        }
      }))
    }

    checkServices()
    const timer = setInterval(checkServices, 30000)

    return () => {
      controller.abort()
      clearInterval(timer)
    }
  }, [])

  return (
    <div className="portal">
      <header className="navbar">
        <a className="brand" href="#">
          <Globe2 size={32} />
          <span>CareLoop <strong>360 AI</strong></span>
        </a>

        <nav>
          <a href="#healthcare">Healthcare</a>
          <a href="#dashboard">Dashboard</a>
          <a href="#intelligence">Intelligence</a>
          <a href="#systems">Systems</a>
        </nav>

        <span className="nav-label">ONE HEALTH</span>
      </header>

      <main>
        <section className="hero">
          <div className="eyebrow">
            <Activity size={16} />
            INTELLIGENT ONE HEALTH ECOSYSTEM
          </div>

          <h1>
            Connected care.<br />
            <span>Intelligence that remembers.</span>
          </h1>

          <p>
            Bringing human and animal healthcare together
            through connected digital services and
            memory-powered artificial intelligence.
          </p>

          <a className="primary-button" href="#healthcare">
            Explore healthcare <ArrowUpRight size={18} />
          </a>

          <div className="technology">
            Powered by Groq · Hindsight · One Health
          </div>
        </section>

        <section id="healthcare" className="section">
          <div className="section-heading">
            <span>CONNECTED HEALTHCARE</span>
            <h2>One platform. Two worlds of care.</h2>
            <p>Choose your healthcare workspace.</p>
          </div>

          <div className="module-grid">
            {modules.map(module => {
              const Icon = module.icon

              return (
                <article
                  className={`module-card ${module.theme}`}
                  key={module.theme}
                >
                  <div className="module-icon">
                    <Icon size={32} />
                  </div>

                  <h3>{module.name}</h3>
                  <p>{module.description}</p>

                  <div className="module-meta">
                    <span><Database size={16} />
                      {module.database}
                    </span>

                    <span className={
                      status[module.theme] === 'Online'
                        ? 'online'
                        : 'neutral'
                    }>
                      {status[module.theme] || 'Checking...'}
                    </span>
                  </div>

                  <a className="module-button" href={module.url}>
                    Open workspace <ArrowUpRight size={18} />
                  </a>
                </article>
              )
            })}
          </div>
        </section>
         
         <OneHealthDashboard />
        <section id="intelligence" className="section">
          <div className="section-heading">
            <span>MEMORY-POWERED AI</span>
            <h2>Beyond ordinary conversations.</h2>
          </div>

          <div className="feature-grid">
            {[
              ['01', 'Retain', 'Save explicitly shared preferences with memory consent.'],
              ['02', 'Recall', 'Retrieve relevant information from previous interactions.'],
              ['03', 'Reflect', 'Generate summaries using remembered context.']
            ].map(([number, title, description]) => (
              <article className="feature" key={number}>
                <span>{number}</span>
                <Brain size={28} />
                <h3>{title}</h3>
                <p>{description}</p>
              </article>
            ))}
          </div>
        </section>

        <section id="systems" className="section">
          <div className="section-heading">
            <span>SYSTEM ARCHITECTURE</span>
            <h2>Connected services. Separate records.</h2>
          </div>

          <div className="system-panel">
            <ShieldCheck size={40} />
            <div>
              <h3>Privacy-conscious healthcare</h3>
              <p>
                Human and animal records remain in separate
                databases. Each healthcare workspace maintains
                its own authentication and AI memory boundaries.
              </p>
              <p>
                Hackathon demonstration only.
                Use fictional information, not real medical data.
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer>
        <strong>CareLoop 360 AI</strong>
        <span>An Intelligent One Health System</span>
        <span>Healthcare · Technology · Intelligence</span>
      </footer>
    </div>
  )
}

export default App