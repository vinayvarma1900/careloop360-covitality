# Installation Guide

## Prerequisites

- Windows 11
- Git
- Python 3.11
- Java JDK 25
- Node.js and npm
- PostgreSQL 18
- Groq API key
- Hindsight API key

## 1. Clone the combined repository

    git clone https://github.com/vinayvarma1900/careloop360-covitality.git
    cd careloop360-covitality

## 2. Human360 backend

    cd careloop-human
    py -3.11 -m venv .venv
    .\.venv\Scripts\python.exe -m pip install -r requirements.txt
    cd ..

## 3. Install frontend dependencies

    cd careloop-human\frontend
    npm ci
    cd ..\..

    cd careloop-animal\frontend
    npm ci
    cd ..\..

    cd careloop-portal
    npm ci
    cd ..

## 4. Animal360 database

Create a fresh PostgreSQL database named animal360_db.

Import the following files in order using psql:

    careloop-animal/database/animal360_schema.sql
    careloop-animal/database/seed/01_species_data.sql

Do not overwrite an existing healthcare database.

## 5. Build Animal360 backend

    cd careloop-animal\backend
    .\mvnw.cmd clean package -DskipTests
    cd ..\..

## 6. Configure credentials

Review .env.example for supported environment variables.

The startup script prompts for required credentials.
The example file is a configuration reference and is not
automatically loaded by the startup script.

Use a unique memory namespace for each deployment.

    $env:CARELOOP_MEMORY_NAMESPACE = "careloop-" + [guid]::NewGuid().ToString("N")

Record and reuse the namespace to retain memory across restarts.

## 7. Launch the applications

    powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\Start-CareLoop.ps1

Open http://localhost:3000 in your browser.

## Important

These installation instructions describe the intended setup.
A complete clean installation of this combined repository has
not yet been verified.

Use fictional demonstration data only.
Never publish API keys, authentication secrets or medical records.

