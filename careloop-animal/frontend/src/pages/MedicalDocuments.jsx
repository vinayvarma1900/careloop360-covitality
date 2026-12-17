import { API } from '../config/api'

import { useCallback, useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'

function MedicalDocuments() {
  const token = localStorage.getItem('token')
  const [searchParams] = useSearchParams()
  const animalIdFromUrl = searchParams.get('animalId')

  const [animals, setAnimals] = useState([])
  const [selectedAnimal, setSelectedAnimal] = useState(
    animalIdFromUrl || ''
  )
  const [documents, setDocuments] = useState([])
  const [loading, setLoading] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')
  const [uploadMessage, setUploadMessage] = useState('')
  const [documentName, setDocumentName] = useState('')
  const [documentType, setDocumentType] = useState('MEDICAL_REPORT')
  const [file, setFile] = useState(null)
  const [previewUrl, setPreviewUrl] = useState('')
  const [previewType, setPreviewType] = useState('')

  const loadDocuments = useCallback(async (animalId) => {
    setLoading(true)
    setError('')

    try {
      const response = await fetch(
        `${API}/medical-documents/animal/${animalId}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      )

      if (!response.ok) {
        throw new Error('Unable to load medical documents.')
      }

      const data = await response.json()
      setDocuments(data)
    } catch (err) {
      setError(err.message)
      setDocuments([])
    } finally {
      setLoading(false)
    }
  }, [token])

  const loadAnimals = useCallback(async () => {
    try {
      const response = await fetch(`${API}/animals`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      })

      if (!response.ok) {
        throw new Error('Unable to load your animals.')
      }

      const data = await response.json()
      setAnimals(data)

      if (data.length > 0) {
        const requestedAnimal = data.find(
          (animal) => String(animal.animalId) === String(animalIdFromUrl)
        )

        const animalToSelect = requestedAnimal || data[0]
        const animalId = String(animalToSelect.animalId)

        setSelectedAnimal(animalId)
        await loadDocuments(animalId)
      } else {
        setSelectedAnimal('')
        setDocuments([])
      }
    } catch (err) {
      setError(err.message)
    }
  }, [token, animalIdFromUrl, loadDocuments])

  const handleAnimalChange = (event) => {
    const animalId = event.target.value

    setSelectedAnimal(animalId)
    setUploadMessage('')

    if (animalId) {
      loadDocuments(animalId)
    } else {
      setDocuments([])
    }
  }

  const handlePreview = async (documentId) => {
    setError('')

    try {
      const response = await fetch(
        `${API}/medical-documents/${documentId}/preview`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      )

      if (!response.ok) {
        throw new Error('Unable to preview document.')
      }

      const blob = await response.blob()
      const url = URL.createObjectURL(blob)

      // Release the previous preview URL before opening another.
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl)
      }

      setPreviewUrl(url)
      setPreviewType(blob.type)
    } catch (err) {
      setError(err.message)
    }
  }

  const closePreview = () => {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl)
    }

    setPreviewUrl('')
    setPreviewType('')
  }

  const handleUpload = async (event) => {
    event.preventDefault()
    setError('')
    setUploadMessage('')

    if (!selectedAnimal) {
      setError('Please select an animal.')
      return
    }

    if (!documentName.trim()) {
      setError('Please enter a document name.')
      return
    }

    if (!file) {
      setError('Please choose a PDF or image file.')
      return
    }

    const allowedTypes = [
      'application/pdf',
      'image/jpeg',
      'image/png',
    ]

    if (!allowedTypes.includes(file.type)) {
      setError('Only PDF, JPG and PNG files are allowed.')
      return
    }

    if (file.size > 10 * 1024 * 1024) {
      setError('File size must not exceed 10 MB.')
      return
    }

    const formData = new FormData()
    formData.append('animalId', selectedAnimal)
    formData.append('documentName', documentName.trim())
    formData.append('documentType', documentType)
    formData.append('file', file)

    setUploading(true)

    try {
      const response = await fetch(
        `${API}/medical-documents`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
          },
          body: formData,
        }
      )

      const result = await response.json()

      if (!response.ok) {
        throw new Error(
          typeof result === 'string'
            ? result
            : 'Document upload failed.'
        )
      }

      setDocumentName('')
      setDocumentType('MEDICAL_REPORT')
      setFile(null)

      const fileInput = window.document.getElementById('medical-file')
      if (fileInput) {
        fileInput.value = ''
      }

      await loadDocuments(selectedAnimal)
      setUploadMessage('Medical document uploaded successfully!')
    } catch (err) {
      setError(err.message)
    } finally {
      setUploading(false)
    }
  }

  useEffect(() => {
    if (!token) {
      window.location.href = '/login'
      return
    }

    const timer = setTimeout(() => {
      loadAnimals()
    }, 0)

    return () => clearTimeout(timer)
  }, [token, loadAnimals])

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl)
      }
    }
  }, [previewUrl])

  return (
    <main className="dashboard-main">
      <section className="dashboard-content">
        <Link to="/dashboard">← Dashboard</Link>

        <p className="eyebrow">ANIMAL360 HEALTH PASSPORT</p>
        <h1>Medical Documents</h1>
        <p>Keep your companion's medical documents organised.</p>

        <div className="animal-form">
          <label htmlFor="document-animal">Choose your animal</label>

          <select
            id="document-animal"
            value={selectedAnimal}
            onChange={handleAnimalChange}
          >
            <option value="">Select an animal</option>

            {animals.map((animal) => (
              <option key={animal.animalId} value={animal.animalId}>
                {animal.animalName}
              </option>
            ))}
          </select>
        </div>

        <h2>Upload a Medical Document</h2>

        <form className="animal-form" onSubmit={handleUpload}>
          <label htmlFor="document-name">Document name</label>

          <input
            id="document-name"
            type="text"
            value={documentName}
            onChange={(event) => setDocumentName(event.target.value)}
            placeholder="Example: Bruno Blood Test Report"
            required
          />

          <label htmlFor="document-type">Document type</label>

          <select
            id="document-type"
            value={documentType}
            onChange={(event) => setDocumentType(event.target.value)}
          >
            <option value="MEDICAL_REPORT">Medical Report</option>
            <option value="PRESCRIPTION">Prescription</option>
            <option value="VACCINATION_RECORD">Vaccination Record</option>
            <option value="DIAGNOSTIC_REPORT">Diagnostic Report</option>
            <option value="OTHER">Other</option>
          </select>

          <label htmlFor="medical-file">
            Choose PDF or image (max 10 MB)
          </label>

          <input
            id="medical-file"
            type="file"
            accept=".pdf,.jpg,.jpeg,.png"
            onChange={(event) => setFile(event.target.files[0] || null)}
            required
          />

          <button type="submit" disabled={uploading || !selectedAnimal}>
            {uploading ? 'Uploading...' : 'Upload Document'}
          </button>
        </form>

        {error && <p role="alert">{error}</p>}
        {uploadMessage && <p role="status">{uploadMessage}</p>}

        <h2>Uploaded Documents</h2>

        {loading && <p>Loading documents...</p>}

        {!loading && !error && documents.length === 0 && (
          <p>No medical documents found for this animal.</p>
        )}

        {!loading && documents.map((document) => (
          <article
            className="animal-profile-card"
            key={document.documentId}
          >
            <h3>{document.documentName}</h3>

            <p>Type: {document.documentType || 'Not specified'}</p>
            <p>Status: {document.verificationStatus || 'PENDING'}</p>

            <p>
              Uploaded:{' '}
              {document.uploadedAt
                ? new Date(document.uploadedAt).toLocaleDateString()
                : 'Date unavailable'}
            </p>

            <a
              href={`${API}/medical-documents/${document.documentId}/download`}
              onClick={async (event) => {
                event.preventDefault()

                try {
                  const response = await fetch(
                    `${API}/medical-documents/${document.documentId}/download`,
                    {
                      headers: {
                        Authorization: `Bearer ${token}`,
                      },
                    }
                  )

                  if (!response.ok) {
                    throw new Error('Unable to download document.')
                  }

                  const blob = await response.blob()
                  const url = window.URL.createObjectURL(blob)
                  const link = window.document.createElement('a')

                  link.href = url
                  link.download = document.documentName
                  link.click()

                  window.setTimeout(() => {
                    window.URL.revokeObjectURL(url)
                  }, 1000)
                } catch (err) {
                  setError(err.message)
                }
              }}
            >
              Download Document
            </a>

            <button
              type="button"
              onClick={() => handlePreview(document.documentId)}
            >
              Preview Document
            </button>

            {previewUrl && (
              <div className="document-preview">
                <button type="button" onClick={closePreview}>
                  Close Preview
                </button>

                {previewType === 'application/pdf' ? (
                  <iframe
                    src={previewUrl}
                    title="Medical Document Preview"
                    width="100%"
                    height="600px"
                  />
                ) : (
                  <img
                    src={previewUrl}
                    alt="Medical Document Preview"
                    style={{
                      maxWidth: '100%',
                      maxHeight: '600px',
                    }}
                  />
                )}
              </div>
            )}
          </article>
        ))}
      </section>
    </main>
  )
}

export default MedicalDocuments
