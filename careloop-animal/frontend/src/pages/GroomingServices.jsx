import { API } from '../config/api'

import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import '../App.css'


function GroomingServices() {
  const navigate = useNavigate()
  const token = localStorage.getItem('token')

  const [activeTab, setActiveTab] = useState('services')
  const [animals, setAnimals] = useState([])
  const [providers, setProviders] = useState([])
  const [services, setServices] = useState([])
  const [allServices, setAllServices] = useState([])
  const [bookings, setBookings] = useState([])
  const [selectedAnimal, setSelectedAnimal] = useState('')
  const [selectedService, setSelectedService] = useState(null)

  const [loading, setLoading] = useState(true)
  const [filtering, setFiltering] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const [form, setForm] = useState({
    bookingDate: '',
    bookingTime: '',
    notes: '',
  })

  const request = useCallback(async (path, options = {}) => {
    const response = await fetch(`${API}${path}`, {
      ...options,
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        ...options.headers,
      },
    })

    if (response.status === 401) {
      localStorage.removeItem('token')
      localStorage.removeItem('user')
      navigate('/login')
      throw new Error('Your session has expired.')
    }

    if (!response.ok) {
      const data = await response.json().catch(() => ({}))

      throw new Error(
        data.message ||
        data.detail ||
        `Request failed (${response.status})`
      )
    }

    if (response.status === 204) {
      return null
    }

    return response.json()
  }, [token, navigate])

  const loadData = useCallback(async () => {
    setLoading(true)
    setError('')

    try {
      const [
        animalData,
        providerData,
        serviceData,
        bookingData,
      ] = await Promise.all([
        request('/animals'),
        request('/grooming-providers'),
        request('/grooming-services'),
        request('/grooming-bookings/mine'),
      ])

      setAnimals(animalData)
      setProviders(providerData)
      setAllServices(serviceData)
      setServices(serviceData)
      setBookings(bookingData)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [request])

  useEffect(() => {
    if (!token) {
      navigate('/login')
      return
    }

    const timer = setTimeout(loadData, 0)

    return () => clearTimeout(timer)
  }, [token, navigate, loadData])

  const handleAnimalChange = async (event) => {
    const animalId = event.target.value

    setSelectedAnimal(animalId)
    setSelectedService(null)
    setError('')
    setMessage('')

    if (!animalId) {
      setServices(allServices)
      return
    }

    const animal = animals.find(
      item => String(item.animalId) === animalId
    )

    if (!animal) {
      setServices([])
      return
    }

    setFiltering(true)
    setServices([])

    try {
      const data = await request(
        `/grooming-services/species/${animal.speciesId}`
      )

      setServices(data)
    } catch (err) {
      setError(err.message)
    } finally {
      setFiltering(false)
    }
  }

  const getAnimalName = (animalId) => {
    return animals.find(
      animal => animal.animalId === animalId
    )?.animalName || `Animal #${animalId}`
  }

  const getProviderName = (providerId) => {
    return providers.find(
      provider => provider.providerId === providerId
    )?.businessName || `Provider #${providerId}`
  }

  const getServiceName = (serviceId) => {
    return allServices.find(
      service => service.serviceId === serviceId
    )?.serviceName || `Service #${serviceId}`
  }

  const formatPrice = (price) => {
    return Number(price).toLocaleString('en-IN', {
      style: 'currency',
      currency: 'INR',
    })
  }

  const getToday = () => {
    const now = new Date()

    const year = now.getFullYear()
    const month = String(now.getMonth() + 1).padStart(2, '0')
    const day = String(now.getDate()).padStart(2, '0')

    return `${year}-${month}-${day}`
  }

  const openBooking = (service) => {
    setError('')
    setMessage('')

    if (!selectedAnimal) {
      setError('Please select your companion first.')
      return
    }

    setSelectedService(service)

    setForm({
      bookingDate: '',
      bookingTime: '',
      notes: '',
    })
  }

  const handleBooking = async (event) => {
    event.preventDefault()

    if (!selectedAnimal || !selectedService || saving) {
      return
    }

    setSaving(true)
    setError('')
    setMessage('')

    try {
      const booking = await request('/grooming-bookings', {
        method: 'POST',
        body: JSON.stringify({
          animalId: Number(selectedAnimal),
          serviceId: selectedService.serviceId,
          bookingDate: form.bookingDate,
          bookingTime: form.bookingTime,
          notes: form.notes,
        }),
      })

      setBookings(previous => [booking, ...previous])
      setSelectedService(null)
      setActiveTab('bookings')
      setMessage('Grooming booking created successfully!')

      setForm({
        bookingDate: '',
        bookingTime: '',
        notes: '',
      })
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  const cancelBooking = async (bookingId) => {
    if (saving) return

    const confirmed = window.confirm(
      'Are you sure you want to cancel this grooming booking?'
    )

    if (!confirmed) return

    setSaving(true)
    setError('')
    setMessage('')

    try {
      const updated = await request(
        `/grooming-bookings/${bookingId}/cancel`,
        { method: 'PUT' }
      )

      setBookings(previous =>
        previous.map(booking =>
          booking.bookingId === bookingId
            ? updated
            : booking
        )
      )

      setMessage('Grooming booking cancelled successfully.')
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  const changeTab = (tab) => {
    setActiveTab(tab)
    setSelectedService(null)
    setError('')
    setMessage('')
  }

  return (
    <main className="page-container grooming-page">

      <div className="grooming-header">
        <div>
          <span className="eyebrow">
            COMPANION WELLNESS
          </span>

          <h1>Grooming Services</h1>

          <p>
            Keep your companions clean, comfortable
            and happy.
          </p>
        </div>

        <Link
          to="/dashboard"
          className="secondary-button"
        >
          ← Dashboard
        </Link>
      </div>

      <div className="grooming-demo-notice">
        Demonstration services and prices.
        Bookings do not represent real-world reservations.
      </div>

      <div className="grooming-tabs">
        <button
          className={activeTab === 'services' ? 'active' : ''}
          onClick={() => changeTab('services')}
          disabled={saving}
        >
          Explore Services
        </button>

        <button
          className={activeTab === 'providers' ? 'active' : ''}
          onClick={() => changeTab('providers')}
          disabled={saving}
        >
          Providers
        </button>

        <button
          className={activeTab === 'bookings' ? 'active' : ''}
          onClick={() => changeTab('bookings')}
          disabled={saving}
        >
          My Bookings
        </button>
      </div>

      {error && (
        <div className="grooming-error" role="alert">
          {error}
        </div>
      )}

      {message && (
        <div className="grooming-success" role="status">
          {message}
        </div>
      )}

      {loading ? (
        <p>Loading grooming services...</p>
      ) : (
        <>
          {activeTab === 'services' && (
            <section>

              <div className="grooming-filter">
                <label htmlFor="grooming-animal">
                  Select your companion
                </label>

                <select
                  id="grooming-animal"
                  value={selectedAnimal}
                  onChange={handleAnimalChange}
                  disabled={saving || filtering}
                >
                  <option value="">
                    Select an animal
                  </option>

                  {animals.map(animal => (
                    <option
                      key={animal.animalId}
                      value={animal.animalId}
                    >
                      {animal.animalName}
                      {animal.breed ? ` — ${animal.breed}` : ''}
                    </option>
                  ))}
                </select>

                <p>
                  Select an animal to discover
                  compatible grooming services.
                </p>

                {animals.length === 0 && (
                  <Link to="/animals">
                    Add your first companion
                  </Link>
                )}
              </div>

              {selectedService && (
                <div className="grooming-booking-form">

                  <h2>Book {selectedService.serviceName}</h2>

                  <p>
                    Companion: {getAnimalName(Number(selectedAnimal))}
                  </p>

                  <p>
                    Duration: {selectedService.durationMinutes} minutes
                  </p>

                  <p>
                    Price: {formatPrice(selectedService.price)}
                  </p>

                  <form onSubmit={handleBooking}>

                    <label htmlFor="grooming-date">
                      Booking date
                    </label>

                    <input
                      id="grooming-date"
                      type="date"
                      min={getToday()}
                      value={form.bookingDate}
                      onChange={event =>
                        setForm({
                          ...form,
                          bookingDate: event.target.value,
                        })
                      }
                      disabled={saving}
                      required
                    />

                    <label htmlFor="grooming-time">
                      Booking time
                    </label>

                    <input
                      id="grooming-time"
                      type="time"
                      value={form.bookingTime}
                      onChange={event =>
                        setForm({
                          ...form,
                          bookingTime: event.target.value,
                        })
                      }
                      disabled={saving}
                      required
                    />

                    <label htmlFor="grooming-notes">
                      Additional notes
                    </label>

                    <textarea
                      id="grooming-notes"
                      placeholder="Special care requirements..."
                      value={form.notes}
                      onChange={event =>
                        setForm({
                          ...form,
                          notes: event.target.value,
                        })
                      }
                      disabled={saving}
                      maxLength={500}
                    />

                    <div className="hero-buttons">
                      <button
                        type="submit"
                        className="primary-button"
                        disabled={saving}
                      >
                        {saving ? 'Booking...' : 'Confirm booking'}
                      </button>

                      <button
                        type="button"
                        className="secondary-button"
                        onClick={() => setSelectedService(null)}
                        disabled={saving}
                      >
                        Close
                      </button>
                    </div>

                  </form>
                </div>
              )}

              <h2>Available grooming services</h2>

              {filtering ? (
                <p>Finding compatible services...</p>
              ) : services.length === 0 ? (
                <p>No compatible grooming services found.</p>
              ) : (
                <div className="grooming-grid">

                  {services.map(service => (
                    <article
                      className="grooming-card"
                      key={service.serviceId}
                    >
                      <div className="grooming-card-icon">
                        ✂️
                      </div>

                      <h3>{service.serviceName}</h3>

                      <p>
                        {service.description ||
                          'Professional companion grooming care.'}
                      </p>

                      <p>
                        {getProviderName(service.providerId)}
                      </p>

                      <span className="grooming-duration">
                        {service.durationMinutes} minutes
                      </span>

                      <h3 className="grooming-price">
                        {formatPrice(service.price)}
                      </h3>

                      <button
                        className="primary-button"
                        onClick={() => openBooking(service)}
                        disabled={saving || filtering}
                      >
                        Book service
                      </button>
                    </article>
                  ))}

                </div>
              )}
            </section>
          )}

          {activeTab === 'providers' && (
            <section>

              <h2>Verified grooming providers</h2>

              {providers.length === 0 ? (
                <p>No grooming providers available.</p>
              ) : (
                <div className="grooming-grid">

                  {providers.map(provider => (
                    <article
                      key={provider.providerId}
                      className="grooming-card"
                    >
                      <div className="grooming-card-icon">
                        🐾
                      </div>

                      <span className="grooming-status confirmed">
                        {provider.verificationStatus}
                      </span>

                      <h3>{provider.businessName}</h3>

                      <p>{provider.address}</p>

                      <p>
                        {provider.city}, {provider.state}
                      </p>

                      {provider.phone && (
                        <p>{provider.phone}</p>
                      )}

                      <button
                        className="secondary-button"
                        onClick={() => changeTab('services')}
                      >
                        Explore services
                      </button>
                    </article>
                  ))}

                </div>
              )}

            </section>
          )}

          {activeTab === 'bookings' && (
            <section>

              <h2>My grooming bookings</h2>

              <p>
                {bookings.length} scheduled or recorded bookings
              </p>

              {bookings.length === 0 ? (
                <p>No grooming bookings found.</p>
              ) : (
                <div className="grooming-grid">

                  {bookings.map(booking => (
                    <article
                      className="grooming-card"
                      key={booking.bookingId}
                    >
                      <span
                        className={`grooming-status ${
                          (booking.status || 'unknown').toLowerCase()
                        }`}
                      >
                        {booking.status || 'UNKNOWN'}
                      </span>

                      <h3>
                        {getAnimalName(booking.animalId)}
                      </h3>

                      <p>
                        {getServiceName(booking.serviceId)}
                      </p>

                      <p>
                        {getProviderName(booking.providerId)}
                      </p>

                      <p>
                        {booking.bookingDate} at{' '}
                        {booking.bookingTime?.slice(0, 5)}
                      </p>

                      <p>
                        {booking.notes || 'No additional notes'}
                      </p>

                      <h3 className="grooming-price">
                        {formatPrice(booking.price)}
                      </h3>

                      {['PENDING', 'CONFIRMED'].includes(
                        booking.status
                      ) && (
                        <button
                          className="secondary-button"
                          disabled={saving}
                          onClick={() =>
                            cancelBooking(booking.bookingId)
                          }
                        >
                          Cancel booking
                        </button>
                      )}
                    </article>
                  ))}

                </div>
              )}

            </section>
          )}
        </>
      )}

    </main>
  )
}

export default GroomingServices
