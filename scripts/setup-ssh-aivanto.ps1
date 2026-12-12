#Requires -Version 7
<#
.SYNOPSIS
    Luo AIvanTO-tunnukselle (aimarkomaatta) suojatun SSH-yhteyden GitHubiin
    ja kytkee tämän repositorion käyttämään sitä.

.DESCRIPTION
    1. Luo salasanalla suojatun ed25519-avaimen (tai FIDO2-laiteavaimen -Fido2).
    2. Rajaa avaintiedoston NTFS-oikeudet vain nykyiselle käyttäjälle.
    3. Käynnistää Windowsin ssh-agentin ja lisää avaimen siihen.
    4. Lisää ~/.ssh/config-tiedostoon host-aliaksen (oletus: github-aivanto).
    5. Varmistaa GitHubin host-avaimen sormenjäljen (MITM-suoja).
    6. Ohjaa lisäämään julkisen avaimen GitHubiin (autentikointi + allekirjoitus).
    7. Testaa, että yhteys tunnistautuu OIKEALLA tunnuksella.
    8. Asettaa repokohtaisesti: SSH-remote, git-identiteetti, commit-allekirjoitus.

    Globaaleihin git-asetuksiin ja muihin SSH-avaimiin (Nortal, St1) ei kosketa.
    Skripti on turvallista ajaa uudelleen.

.EXAMPLE
    pwsh -File scripts/setup-ssh-aivanto.ps1
.EXAMPLE
    pwsh -File scripts/setup-ssh-aivanto.ps1 -Fido2
#>
[CmdletBinding()]
param(
    [string]$GitHubUser = 'aimarkomaatta',
    [string]$GitName    = 'aimarkomaatta',
    [string]$GitEmail   = 'marko.maatta@aivanto.fi',
    [string]$HostAlias  = 'github-aivanto',
    [string]$KeyName    = 'id_ed25519_aivanto',
    [string]$Repo       = 'AIvanTO-Oy/aiblueprint',
    [switch]$Fido2
)

$ErrorActionPreference = 'Stop'

# GitHubin julkaisema ed25519-host-avaimen sormenjälki:
# https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/githubs-ssh-key-fingerprints
$GitHubEd25519Fingerprint = 'SHA256:+DiY3wvvV6TuJJhbpZisF/zLDA0zPMSvHdkr4UvCOqU'

# Käytetään Windowsin OpenSSH:ta, koska globaali core.sshCommand osoittaa siihen
# ja vain se puhuu Windowsin ssh-agent-palvelun kanssa.
$OpenSsh  = 'C:/Windows/System32/OpenSSH'
$SshExe   = "$OpenSsh/ssh.exe"
$KeygenExe= "$OpenSsh/ssh-keygen.exe"
$AddExe   = "$OpenSsh/ssh-add.exe"
$ScanExe  = "$OpenSsh/ssh-keyscan.exe"
foreach ($exe in $SshExe, $KeygenExe, $AddExe, $ScanExe) {
    if (-not (Test-Path $exe)) { throw "Puuttuu: $exe. Asenna Windowsin OpenSSH Client (Asetukset > Valinnaiset ominaisuudet)." }
}

$SshDir     = Join-Path $HOME '.ssh'
$KeyPath    = Join-Path $SshDir $KeyName
$PubPath    = "$KeyPath.pub"
$ConfigPath = Join-Path $SshDir 'config'
$KnownHosts = Join-Path $SshDir 'known_hosts'
$Signers    = Join-Path $SshDir 'allowed_signers'
$RepoRoot   = (git -C $PSScriptRoot rev-parse --show-toplevel).Trim()
$Fwd        = { param($p) $p -replace '\\', '/' }   # git-konfiguraatioon kauttaviivat

function Write-Step($n, $text) { Write-Host "`n[$n/8] $text" -ForegroundColor Cyan }
function Write-Ok($text)      { Write-Host "  OK  $text" -ForegroundColor Green }
function Write-Warn2($text)   { Write-Host "  !!  $text" -ForegroundColor Yellow }

New-Item -ItemType Directory -Force $SshDir | Out-Null

# --- 1. Avain ---------------------------------------------------------------
Write-Step 1 'SSH-avain'
if (Test-Path $KeyPath) {
    Write-Ok "Avain on jo olemassa: $KeyPath (käytetään sitä)"
} else {
    $type = $Fido2 ? 'ed25519-sk' : 'ed25519'
    $kgArgs = @('-t', $type, '-a', '100', '-C', "$GitHubUser@aivanto ($env:COMPUTERNAME)", '-f', $KeyPath)
    if ($Fido2) { $kgArgs += @('-O', 'verify-required') }
    Write-Host '  Anna avaimelle VAHVA salasana (passphrase). Tyhjä salasana hylätään.'
    & $KeygenExe @kgArgs
    if ($LASTEXITCODE -ne 0) { throw 'ssh-keygen epäonnistui.' }
}

if (-not $Fido2) {
    # Jos avaimen saa auki tyhjällä salasanalla, se ei ole suojattu.
    & $KeygenExe -y -P '' -f $KeyPath *> $null
    if ($LASTEXITCODE -eq 0) {
        throw "Avaimella $KeyPath ei ole salasanaa. Lisää se: ssh-keygen -p -f `"$KeyPath`" ja aja skripti uudelleen."
    }
    Write-Ok 'Avain on suojattu salasanalla'
}

# --- 2. Tiedosto-oikeudet ----------------------------------------------------
Write-Step 2 'Avaintiedoston oikeudet'
$me = [System.Security.Principal.WindowsIdentity]::GetCurrent().Name
icacls $KeyPath /inheritance:r /grant:r "${me}:F" | Out-Null
if ($LASTEXITCODE -ne 0) { throw 'icacls epäonnistui.' }
Write-Ok "Vain käyttäjällä $me on pääsy yksityiseen avaimeen"

# --- 3. ssh-agent ------------------------------------------------------------
Write-Step 3 'Windowsin ssh-agent'
$agent = Get-Service ssh-agent
if ($agent.StartType -ne 'Automatic' -or $agent.Status -ne 'Running') {
    Write-Host '  ssh-agent pitää ottaa käyttöön (vaatii järjestelmänvalvojan oikeudet, UAC-kehote).'
    Start-Process pwsh -Verb RunAs -Wait -ArgumentList '-NoProfile', '-Command',
        'Set-Service ssh-agent -StartupType Automatic; Start-Service ssh-agent'
    $agent = Get-Service ssh-agent
    if ($agent.Status -ne 'Running') { throw 'ssh-agent ei käynnistynyt.' }
}
Write-Ok 'ssh-agent käynnissä'

$fp = (& $KeygenExe -lf $PubPath).Split(' ')[1]
$loaded = (& $AddExe -l 2>$null) -join "`n"
if ($loaded -notmatch [regex]::Escape($fp)) {
    Write-Host '  Lisätään avain agenttiin (kysyy avaimen salasanan kerran).'
    & $AddExe $KeyPath
    if ($LASTEXITCODE -ne 0) { throw 'ssh-add epäonnistui.' }
}
Write-Ok "Avain agentissa ($fp)"

# --- 4. ~/.ssh/config ----------------------------------------------------------
Write-Step 4 "SSH-konfiguraatio (Host $HostAlias)"
$existing = (Test-Path $ConfigPath) ? (Get-Content $ConfigPath -Raw) : ''
if ($existing -match "(?m)^\s*Host\s+$([regex]::Escape($HostAlias))\s*$") {
    Write-Ok "Host $HostAlias on jo määritelty – ei muutoksia"
} else {
    $block = @"

# AIvanTO ($GitHubUser) – lisätty scripts/setup-ssh-aivanto.ps1
Host $HostAlias
    HostName github.com
    User git
    IdentityFile ~/.ssh/$KeyName
    IdentitiesOnly yes
    StrictHostKeyChecking yes
"@
    Add-Content -Path $ConfigPath -Value $block -Encoding utf8NoBOM
    Write-Ok "Lisätty $ConfigPath"
}

# --- 5. GitHubin host-avain ----------------------------------------------------
Write-Step 5 'GitHubin host-avaimen varmistus'
$known = (Test-Path $KnownHosts) ? ((& $KeygenExe -l -F github.com -f $KnownHosts 2>$null) -join "`n") : ''
if ($known -match [regex]::Escape($GitHubEd25519Fingerprint)) {
    Write-Ok 'known_hosts sisältää GitHubin oikean ed25519-avaimen'
} else {
    $tmp = New-TemporaryFile
    try {
        & $ScanExe -t ed25519 github.com 2>$null | Set-Content $tmp -Encoding ascii
        $scanned = (& $KeygenExe -lf $tmp) -join "`n"
        if ($scanned -notmatch [regex]::Escape($GitHubEd25519Fingerprint)) {
            throw "GitHubin host-avain EI vastaa julkaistua sormenjälkeä! Mahdollinen MITM. Saatu: $scanned"
        }
        Get-Content $tmp | Add-Content $KnownHosts -Encoding ascii
        Write-Ok 'GitHubin host-avain tarkistettu ja lisätty known_hosts-tiedostoon'
    } finally { Remove-Item $tmp -Force }
}

# --- 6. Julkinen avain GitHubiin ------------------------------------------------
Write-Step 6 "Julkinen avain GitHub-tunnukselle $GitHubUser"
$pub = (Get-Content $PubPath -Raw).Trim()
Set-Clipboard -Value $pub
Write-Host "  Julkinen avain on kopioitu leikepöydälle:`n  $pub`n"
Write-Host "  Kirjaudu selaimessa tunnuksella '$GitHubUser' (EI St1-/Nortal-tunnuksella) ja lisää avain KAHDESTI:" -ForegroundColor Yellow
Write-Host '    a) Key type: Authentication Key   (git push/pull)'
Write-Host '    b) Key type: Signing Key          (Verified-merkintä commiteille)'
Write-Host "  Varmista myös, että $GitEmail on vahvistettu sähköposti tunnuksella $GitHubUser"
Write-Host '  ja että tunnuksella on kaksivaiheinen tunnistautuminen (2FA) päällä.'
Write-Warn2 "Älä käytä 'gh ssh-key add' -komentoa: gh on kirjautunut eri tunnukselle."
Start-Process 'https://github.com/settings/ssh/new'
Read-Host '  Paina Enter, kun avain on lisätty molempina tyyppeinä'

# --- 7. Yhteystesti -------------------------------------------------------------
Write-Step 7 'Yhteystesti'
$out = (& $SshExe -T "git@$HostAlias" 2>&1) -join "`n"
if ($out -notmatch "Hi $([regex]::Escape($GitHubUser))!") {
    throw "Tunnistautuminen ei onnistunut tunnuksella $GitHubUser. Vastaus: $out"
}
Write-Ok "GitHub tunnisti käyttäjän $GitHubUser"

# --- 8. Repokohtaiset git-asetukset ----------------------------------------------
Write-Step 8 "Repositorion asetukset ($RepoRoot)"
$sshUrl = "git@${HostAlias}:$Repo.git"

$line = "$GitEmail namespaces=`"git`" $pub"
$signersContent = (Test-Path $Signers) ? (Get-Content $Signers -Raw) : ''
if ($signersContent -notmatch [regex]::Escape($pub)) { Add-Content $Signers $line -Encoding utf8NoBOM }

$settings = [ordered]@{
    'user.name'                 = $GitName
    'user.email'                = $GitEmail
    'gpg.format'                = 'ssh'
    'user.signingkey'           = (& $Fwd $PubPath)
    'gpg.ssh.program'           = "$OpenSsh/ssh-keygen.exe"
    'gpg.ssh.allowedSignersFile'= (& $Fwd $Signers)
    'commit.gpgsign'            = 'true'
    'tag.gpgsign'               = 'true'
}
foreach ($k in $settings.Keys) { git -C $RepoRoot config --local $k $settings[$k] }
git -C $RepoRoot remote set-url origin $sshUrl
Write-Ok "origin -> $sshUrl"

git -C $RepoRoot ls-remote --heads origin main | Out-Null
if ($LASTEXITCODE -ne 0) {
    throw "Repoon $Repo ei päästy. Onko $GitHubUser jäsen organisaatiossa AIvanTO-Oy ja onko sillä kirjoitusoikeus?"
}
Write-Ok 'Remote vastaa SSH:n yli'

Write-Host "`nValmis. Seuraava commit allekirjoitetaan automaattisesti." -ForegroundColor Green
Write-Host 'Tarkista allekirjoitus commitin jälkeen:  git log --show-signature -1'
