# Animal360 Database

PostgreSQL database for the Animal360 companion animal
healthcare and welfare platform.

## Requirements

- PostgreSQL 18 (development version)
- pgAdmin 4 or PostgreSQL command-line tools

## Database Structure

| File | Purpose |
|---|---|
| animal360_schema.sql | Complete database schema with 32 tables |
| seed/01_species_data.sql | Reference data for 24 animal species |
| schema/ | Historical modular schema development files |

## Fresh Database Installation

1. Open pgAdmin 4.
2. Create a new database named animal360_db.
3. Open the Query Tool for the new database.
4. Load and execute animal360_schema.sql.
5. Load and execute seed/01_species_data.sql.

Alternatively, using PostgreSQL command-line tools from
the repository root:

```powershell
createdb -U postgres animal360_db

psql -X -v ON_ERROR_STOP=1 -U postgres -d animal360_db -f database/animal360_schema.sql

psql -X -v ON_ERROR_STOP=1 -U postgres -d animal360_db -f database/seed/01_species_data.sql
```

## Verify Installation

```sql
SELECT COUNT(*) FROM public.species;
```

Expected result: 24.

## Supported Animal Groups

| Group | Species |
|---|---:|
| Mammal | 7 |
| Bird | 4 |
| Fish | 3 |
| Reptile | 4 |
| Amphibian | 2 |
| Arachnid | 2 |
| Invertebrate | 2 |
| Total | 24 |

## Backend Configuration

Database: animal360_db
Host: localhost
Port: 5432

Provide the database password through the DB_PASSWORD
environment variable.

Hibernate automatic schema generation is disabled.
Import the database schema before starting the backend.

## Privacy and Security

The supplied schema and species seed are intended for
fresh installations and contain no exported healthcare
records.

Never publish development database dumps, credentials,
medical documents or personal information.

## Important Notes

- Do not import the full schema into an existing database.
- Historical modular SQL files are not required for setup.
- Species seed insertion ignores duplicate species names.
- A fresh database installation has not yet been validated.
- Additional service and demonstration records may need
  to be created after installation.
