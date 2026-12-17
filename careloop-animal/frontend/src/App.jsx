import OwnerPrescriptions from './pages/OwnerPrescriptions'
import MedicalRecords from './pages/MedicalRecords'
import AiAssistant from './pages/AiAssistant'
import { useState } from 'react'
import './App.css'
import { Routes, Route, Link } from 'react-router-dom'
import Login from './pages/Login'
import Register from './pages/Register'
import Dashboard from './pages/Dashboard'
import Animals from './pages/Animals'
import Vaccinations from './pages/Vaccinations'
import Appointments from './pages/Appointments'
import VetDiagnostic from './pages/VetDiagnostic'
import MedicalDocuments from './pages/MedicalDocuments'
import RescueAdoption from './pages/RescueAdoption'
import AdminAdoptionApplications from './pages/AdminAdoptionApplications'
import LostFound from './pages/LostFound'
import PetPharmacy from './pages/PetPharmacy'
import AdminDashboard from './pages/AdminDashboard'
import GroomingServices from './pages/GroomingServices'
import VeterinarianDashboard from './pages/VeterinarianDashboard'
import SessionHandoff from './pages/SessionHandoff'

const services = [
  { name: 'Wellness consultation', price: 499 },
  { name: 'Vaccination', price: 299 },
  { name: 'Diagnostic tests', price: 699 },
  { name: 'Grooming', price: 399 },
]

const animals = ['Dog', 'Cat', 'Bird', 'Rabbit', 'Small Mammals', 'Fish', 'Reptiles', 'Amphibians', 'Other'];

const features = [
  ['♡', 'Veterinary care', 'Connect with veterinary professionals.'],
  ['✳', 'Health records', 'Keep medical history and vaccinations organised.'],
  ['⌕', 'AI health assistant', 'Explore helpful animal-care guidance.'],
  ['✂', 'Grooming & wellness', 'Discover grooming and wellness services.'],
  ['＋', 'Pharmacy & diagnostics', 'Find essential medicines and diagnostic support.'],
  ['⌂', 'Rescue & adoption', 'Help animals find safety and loving homes.'],
]

function HomePage() {
  const [animal, setAnimal] = useState('Dog')
  const [selectedServices, setSelectedServices] = useState([
    'Wellness consultation',
  ])

  const estimate = services
    .filter(service => selectedServices.includes(service.name))
    .reduce((total, service) => total + service.price, 0)

  const toggleService = name => {
    setSelectedServices(current =>
      current.includes(name)
        ? current.filter(item => item !== name)
        : [...current, name]
    )
  }

  return (
    <div className="app">
      <nav className="navbar">
        <a className="logo" href="#home">
          <span className="logo-icon">✿</span>
          Animal<span>360</span>
        </a>

        <div className="nav-links">
          <a href="#how-it-works">How It Works</a>
          <a href="#services">What We Offer</a>
          <a href="#animals">Animals</a>
          <a href="#about">About Us</a>
        </div>

        <div className="nav-actions">
          <a href="/login" className="login-link">Log in</a>
          <a href="/register" className="nav-button">Get Started ↗</a>
        </div>
      </nav>

      <main>
        <section className="hero" id="home">
          <div className="hero-left">
            <span className="eyebrow">
              <span className="status-dot"></span>
              A HOME FOR EVERY ANIMAL'S WELLNESS
            </span>

            <h1>
              Every life deserves
              <br />
              <span>better care.</span>
            </h1>

            <p className="hero-description">
              From everyday health to essential care, discover a
              connected world of animal healthcare with Animal360.
              Because caring should be simple.
            </p>

            <div className="hero-buttons">
              <a href="/register" className="primary-button">
                Start your journey ↗
              </a>
              <a href="#services" className="secondary-button">
                Explore services →
              </a>
            </div>

            <div className="hero-stats">
              <div>
                <strong>24</strong>
                <span>Supported species</span>
              </div>

              <div>
                <strong>One</strong>
                <span>Connected platform</span>
              </div>

              <div>
                <strong>360°</strong>
                <span>Care experience</span>
              </div>
            </div>

            <div className="hero-gallery">
              <img
                src="https://images.unsplash.com/photo-1543466835-00a7907e9de1?w=400"
                alt="Dog"
              />
              <img
                src="https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?w=400"
                alt="Cat"
              />
              <img
                src="https://images.unsplash.com/photo-1552728089-57bdde30beb3?w=400"
                alt="Bird"
              />
              <img src="/hamster.png" alt="Hamster" />
            </div>
          </div>

          <div className="hero-right">
            <div className="estimator-card">
              <div className="estimator-heading">
                <span className="estimator-icon">✳</span>
                <div>
                  <h2>Find the right care</h2>
                  <p>A simple starting point for your animal.</p>
                </div>
              </div>

              <div className="estimator-body">
                <label>CHOOSE YOUR ANIMAL</label>

                <div className="animal-options">
                  {animals.map(item => (
                    <button
                      key={item}
                      className={
                        animal === item
                          ? 'animal-option active'
                          : 'animal-option'
                      }
                      onClick={() => setAnimal(item)}
                    >
                      {item}
                    </button>
                  ))}
                </div>

                <label>WHAT CARE DO YOU NEED?</label>

                <div className="service-options">
                  {services.map(service => (
                    <label className="service-option" key={service.name}>
                      <input
                        type="checkbox"
                        checked={selectedServices.includes(service.name)}
                        onChange={() => toggleService(service.name)}
                      />
                      <span>{service.name}</span>
                      <small>₹{service.price}</small>
                    </label>
                  ))}
                </div>

                <div className="estimate-total">
                  <div>
                    <span>Illustrative estimate</span>
                    <strong>₹{estimate.toLocaleString('en-IN')}</strong>
                  </div>
                  <a href="/register">Get started ↗</a>
                </div>

                <p className="estimate-note">
                  Demo estimates only. Actual service charges may vary.
                </p>
              </div>
            </div>

            <div className="floating-note">
              <span>♡</span>
              Care for every kind of life.
            </div>
          </div>
        </section>

        

<section className="pet-categories" id="animals">
  <div className="pet-category-grid">
    {[
      ['🐕', 'Dogs'],
      ['🐈', 'Cats'],
      ['🦜', 'Birds'],
      ['🐇', 'Rabbits'],
      ['🐹', 'Small Mammals'],
      ['🐠', 'Fish'],
      ['🦎', 'Reptiles'],
      ['🐸', 'Amphibians'],
      ['🐾', 'Other Pets'],
    ].map(([icon, name]) => (
      <div className="pet-category-card" key={name}>
        <span>{icon}</span>
        <h3>{name}</h3>
      </div>
    ))}
  </div>
</section>

        
<section className="services-section" id="services">
  <div className="section-heading">
    <span className="eyebrow">WHAT WE BRING TOGETHER</span>
    <h2>Thoughtful care, connected.</h2>
    <p>
      From everyday wellness to essential healthcare,
      everything your animal needs is closer than ever.
    </p>
  </div>

  <div className="service-grid">
    {features.map(([icon, title, description], index) => (
      <article className="service-card" key={title}>
        <div className="service-card-top">
          <span className="card-icon">{icon}</span>
          <span className="service-number">
            0{index + 1}
          </span>
        </div>

        <h3>{title}</h3>
        <p>{description}</p>

        <a href="/register" className="service-link">
          Explore service <span>↗</span>
        </a>
      </article>
    ))}
  </div>
</section>


        
<section className="journey-section" id="how-it-works">
  <span className="eyebrow">A SIMPLER WAY TO CARE</span>
  <h2>Your animal's care journey, made easier.</h2>
  <p className="journey-description">
    Everything your animal needs, connected in one simple journey.
  </p>

  <div className="journey-grid">
    <div className="journey-card">
      <div className="journey-icon">🐾</div>
      <span className="journey-number">01</span>
      <h3>Create your profile</h3>
      <p>
        Register and add your animal's profile with essential details,
        species, breed and health information.
      </p>
    </div>

    <div className="journey-card">
      <div className="journey-icon">🩺</div>
      <span className="journey-number">02</span>
      <h3>Discover services</h3>
      <p>
        Find veterinarians, clinics, grooming, vaccinations and
        healthcare services for your animal.
      </p>
    </div>

    <div className="journey-card">
      <div className="journey-icon">❤️</div>
      <span className="journey-number">03</span>
      <h3>Stay connected</h3>
      <p>
        Book appointments, manage medical records and keep track
        of your animal's health journey.
      </p>
    </div>
  </div>
</section>



       <section className="about-section" id="about">

          <div className="section-heading">
            <span className="eyebrow">ABOUT ANIMAL360</span>

            <h2>One platform. Every companion. Complete care.</h2>

            <p>
              Animal360 is an integrated digital animal healthcare
              platform designed to simplify pet care through technology,
              accessibility and compassion.
            </p>
          </div>

          <div className="service-grid">

            <article className="service-card">
              <span className="card-icon">♡</span>
              <h3>Our Mission</h3>
              <p>
                Make animal healthcare more accessible, organised
                and convenient for every pet owner.
              </p>
            </article>

            <article className="service-card">
              <span className="card-icon">✦</span>
              <h3>Intelligent Care</h3>
              <p>
                Combine digital health passports, vaccination alerts
                and intelligent care guidance in one connected platform.
              </p>
            </article>

            <article className="service-card">
              <span className="card-icon">🐾</span>
              <h3>Beyond Healthcare</h3>
              <p>
                Support animal welfare through rescue, adoption,
                lost and found, grooming and pharmacy services.
              </p>
            </article>

          </div>

        </section>

        <section className="closing-section">
          <h2>Better care begins with you.</h2>
          <p>Join us in building a more caring world for every animal.</p>

          <a href="/register" className="primary-button">
            Join Animal360 ↗
          </a>
        </section>
      </main>

      <footer className="footer">
        <a className="logo" href="#home">
          <span className="logo-icon">✿</span>
          Animal<span>360</span>
        </a>
        <p>Every life deserves better care.</p>
        <span>© 2026 Animal360</span>
      </footer>
    </div>
  )
}

function NotFound() {
  return (
    <main className="closing-section">
      <h1>404 — Page not found</h1>
      <p>The page you requested does not exist.</p>
      <Link to="/" className="primary-button">Back to home</Link>
    </main>
  )
}

function App() {
  return (
    <Routes>
      <Route path="/vet/dashboard" element={<VeterinarianDashboard />} />
      <Route path="/ai-assistant" element={<AiAssistant />} />
      <Route path="/" element={<HomePage />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/dashboard" element={<Dashboard />} />
      <Route path="/prescriptions" element={<OwnerPrescriptions />} />
      <Route path="/medical-records" element={<MedicalRecords />} />
      <Route path="/animals" element={<Animals />} />
      <Route path="/vaccinations" element={<Vaccinations />} />
      <Route path="/appointments" element={<Appointments />} />
      <Route path="/vet-diagnostic" element={<VetDiagnostic />} />
      <Route path="/rescue-adoption" element={<RescueAdoption />} />
      <Route path="/lost-found" element={<LostFound />} />
      <Route path="/pet-pharmacy" element={<PetPharmacy />} />
      <Route path="/grooming-services" element={<GroomingServices />} />
      <Route path="/medical-documents" element={<MedicalDocuments />} />
      <Route
        path="/admin/adoption-applications"
        element={<AdminAdoptionApplications />}
      />
      <Route
        path="/admin/dashboard"
        element={<AdminDashboard />}
      />
      <Route path="*" element={<NotFound />} />
      <Route
        path="/session-handoff"
        element={<SessionHandoff />}
      />
    </Routes>
  )
}

export default App
