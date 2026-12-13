#Requires -RunAsAdministrator
[CmdletBinding()]
param()
$ErrorActionPreference = 'Stop'
$hostsPath = Join-Path $env:WINDIR 'System32\drivers\etc\hosts'
$domain = 'uniborrow.com'
$original = [IO.File]::ReadAllText($hostsPath)
$activeLines = $original -split '\r?\n' | Where-Object { $_ -notmatch '^\s*#' }
foreach ($line in $activeLines) {
    $parts = ($line -split '#', 2)[0].Trim() -split '\s+'
    if ($parts.Count -gt 1 -and $parts[1..($parts.Count - 1)] -contains $domain) {
        if ($parts[0] -ne '127.0.0.1') {
            throw 'uniborrow.com already has a different mapping. No changes were made.'
        }
        Write-Host 'uniborrow.com already points to 127.0.0.1.'
        exit 0
    }
}
# Back up outside the repository before changing this system file.
$backupDir = Join-Path $env:USERPROFILE '.uniborrow-local\hosts-backups'
New-Item -ItemType Directory -Force -Path $backupDir | Out-Null
$backup = Join-Path $backupDir ('hosts-' + (Get-Date -Format 'yyyyMMdd-HHmmss-ffff') + '.bak')
Copy-Item -LiteralPath $hostsPath -Destination $backup
$suffix = if ($original.EndsWith("`n") -or $original.Length -eq 0) { '' } else { "`r`n" }
[IO.File]::AppendAllText($hostsPath, $suffix + "127.0.0.1 uniborrow.com # UniBorrow local only`r`n", [Text.Encoding]::ASCII)
Clear-DnsClientCache
Write-Host "Local domain configured. Backup: $backup"
Write-Host 'Open http://uniborrow.com after npm start. This does not register a public domain.'
