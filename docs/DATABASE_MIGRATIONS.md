# Database migration setup

Never use `prisma db push` or reset the main `entrivo` database. A scratch database is required for fresh migration and E2E validation.

## Windows cmd

Set the PostgreSQL URL from the environment and create a scratch database:

```bat
for /f "tokens=1,* delims==" %i in (.env) do @if "%i"=="DATABASE_URL" set "DATABASE_URL=%j"
"C:\Program Files\PostgreSQL\18\bin\psql.exe" "%DATABASE_URL%" -v ON_ERROR_STOP=1 -c "CREATE DATABASE entrivo_e2e;"
set "DATABASE_URL=postgresql://<user>:<password>@localhost:5432/entrivo_e2e"
pnpm exec prisma migrate deploy
pnpm exec prisma migrate status
pnpm exec prisma migrate dev --create-only
```

Create a copy of the main database only after a fresh `pg_dump` backup:

```bat
for /f "tokens=1,* delims==" %i in (.env) do @if "%i"=="DATABASE_URL" set "DATABASE_URL=%j"
"C:\Program Files\PostgreSQL\18\bin\pg_dump.exe" "%DATABASE_URL%" --format=custom --file=entrivo-backup.dump
"C:\Program Files\PostgreSQL\18\bin\psql.exe" "%DATABASE_URL%" -v ON_ERROR_STOP=1 -c "CREATE DATABASE entrivo_migration_copy WITH TEMPLATE entrivo;"
```

## Windows PowerShell

```powershell
$line = Get-Content .env | Where-Object { $_ -match '^DATABASE_URL=' } | Select-Object -First 1
$databaseUrl = $line.Substring('DATABASE_URL='.Length)
& 'C:\Program Files\PostgreSQL\18\bin\psql.exe' $databaseUrl -v ON_ERROR_STOP=1 -c 'CREATE DATABASE entrivo_e2e;'
$env:DATABASE_URL = 'postgresql://<user>:<password>@localhost:5432/entrivo_e2e'
pnpm exec prisma migrate deploy
pnpm exec prisma migrate status
pnpm exec prisma migrate dev --create-only
```

Create a copy only after a fresh backup:

```powershell
$line = Get-Content .env | Where-Object { $_ -match '^DATABASE_URL=' } | Select-Object -First 1
$databaseUrl = $line.Substring('DATABASE_URL='.Length)
& 'C:\Program Files\PostgreSQL\18\bin\pg_dump.exe' $databaseUrl --format=custom --file=entrivo-backup.dump
& 'C:\Program Files\PostgreSQL\18\bin\psql.exe' $databaseUrl -v ON_ERROR_STOP=1 -c 'CREATE DATABASE entrivo_migration_copy WITH TEMPLATE entrivo;'
```

The main `entrivo` database must not be reset or modified by migration testing. If a migration file is edited after it was already applied, reconcile the copy first and obtain approval before any checksum metadata change in `entrivo`.
