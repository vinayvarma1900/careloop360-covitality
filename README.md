# CareLoop 360: CoVitality

### An Intelligent One Health System for Human and Animal Healthcare

CareLoop 360: CoVitality integrates human healthcare, animal healthcare
and persistent AI memory into a unified digital healthcare ecosystem.

## Project Status

Working MVP - under active development.

## Core Modules

### Human360

- Patient and doctor authentication
- Doctor availability and appointment management
- Medical records and health documents
- Medication management and dose tracking
- Email OTP and password recovery
- Video consultation management
- AI healthcare assistant

### Animal360

- Animal profiles and digital health passports
- Veterinary appointments
- Vaccination management
- Medical records and documents
- Rescue and adoption
- AI animal healthcare assistant

### Unified One Health Portal

- Central healthcare dashboard
- Human and animal healthcare account connections
- Independent account sessions
- Secure session handoff between applications

## Persistent AI Memory

CareLoop 360 integrates Hindsight by Vectorize with Groq-powered
AI assistants to retain and recall explicitly supplied information
across conversations.

Demonstrated capabilities:

- Persistent memory retention
- Cross-conversation memory recall
- Separate human and animal memory namespaces
- Personalized healthcare assistance
- Provider failure handling

Learn more:

- https://github.com/vectorize-io/hindsight
- https://hindsight.vectorize.io/
- https://vectorize.io/what-is-agent-memory

## Technology Stack

| Component | Technology |
|---|---|
| Human backend | Python, FastAPI, SQLAlchemy |
| Animal backend | Java, Spring Boot |
| Frontend | React, Vite |
| Databases | SQLite, PostgreSQL |
| Authentication | JWT |
| AI inference | Groq |
| Persistent memory | Hindsight |
| Startup automation | PowerShell |

## Repository Structure

    careloop360-covitality/
    |-- careloop-human/
    |-- careloop-animal/
    |-- careloop-portal/
    |-- docs/
    |-- .env.example
    |-- .gitignore
    |-- Start-CareLoop.ps1
    |-- README.md

## Getting Started

Follow the [Installation Guide](docs/INSTALLATION.md).

## Application Services

| Service | Local URL |
|---|---|
| Unified portal | http://localhost:3000 |
| Human frontend | http://localhost:5174 |
| Animal frontend | http://localhost:5173 |
| Human backend | http://localhost:8000 |
| Animal backend | http://localhost:8080 |

## Security and Privacy

- Environment-based credential configuration
- Role-based access controls
- Separate healthcare account sessions
- User-scoped AI memory
- Temporary and in-memory automated test storage

Real credentials and private healthcare records must never be
committed to this repository.

## Current Limitations

- This is a development MVP, not a production-certified system.
- Standalone installation of the combined repository is unverified.
- Human360 collected 106 automated tests successfully, but regression
  execution encountered a Windows asynchronous socket guard issue.
- Final integration testing and interface polishing remain ongoing.
- AI-generated information does not replace professional medical
  or veterinary advice.

## Developer

Tamada Vinay Varma

## Project Vision

Connecting human and animal wellbeing through intelligent,
accessible and unified One Health technology.
