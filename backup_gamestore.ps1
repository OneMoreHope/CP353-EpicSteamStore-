$ErrorActionPreference = 'Stop'

$pgDump = 'C:\Program Files\PostgreSQL\19\bin\pg_dump.exe'
$workspace = 'C:\Users\Administrator\Documents\GitHub\CP353-EpicSteamStore-'
$backupFile = Join-Path $workspace 'gamestore_backup.sql'
$tempFile = Join-Path $workspace 'gamestore_backup.sql.tmp'
$logFile = Join-Path $workspace 'gamestore_backup.log'

if (-not (Test-Path $pgDump)) {
    Add-Content -Path $logFile -Value "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') ERROR: pg_dump.exe not found"
    exit 1
}

$env:PGPASSWORD = '1234'

try {
    & $pgDump --host=localhost --port=5432 --username=testuser --dbname=gamestore --format=plain --no-owner --file=$tempFile
    if ($LASTEXITCODE -ne 0) {
        throw "pg_dump exited with code $LASTEXITCODE"
    }

    Move-Item -Path $tempFile -Destination $backupFile -Force
    Add-Content -Path $logFile -Value "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') Backup updated successfully"
}
catch {
    if (Test-Path $tempFile) {
        Remove-Item $tempFile -Force
    }
    Add-Content -Path $logFile -Value "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') ERROR: $($_.Exception.Message)"
    exit 1
}
finally {
    Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue
}
