$ErrorActionPreference = 'Continue'
$env:PGPASSWORD = 'flow182_dev'
$psql = 'C:\Program Files\PostgreSQL\18\bin\psql.exe'

function Reset-RL { & $psql -U flow182 -h localhost -p 5433 -d flow182 -c "DELETE FROM rate_limits;" -t | Out-Null }

function Hit($url, $body) {
  try {
    $r = Invoke-WebRequest -Uri $url -Method POST -ContentType 'application/json' -Body $body -UseBasicParsing -TimeoutSec 10
    return [pscustomobject]@{ Code=$r.StatusCode; Limit=$r.Headers['X-RateLimit-Limit']; Rem=$r.Headers['X-RateLimit-Remaining'] }
  } catch {
    $resp = $_.Exception.Response
    $code = if ($resp) { $resp.StatusCode.value__ } else { 0 }
    $lim = if ($resp) { $resp.Headers['X-RateLimit-Limit'] } else { $null }
    $rem = if ($resp) { $resp.Headers['X-RateLimit-Remaining'] } else { $null }
    return [pscustomobject]@{ Code=$code; Limit=$lim; Rem=$rem }
  }
}

Write-Host "`n=== T1 SIGNUP (5/h IP) ==="
Reset-RL
for ($i=1; $i -le 6; $i++) {
  $b = @{ email="t1u$i$(Get-Random)@x.dev"; password='abcdef'; name='X' } | ConvertTo-Json
  $r = Hit 'http://localhost:3182/api/auth/signup' $b
  Write-Host ("  {0}: {1}  L={2} R={3}" -f $i, $r.Code, $r.Limit, $r.Rem)
}

Write-Host "`n=== T2 SIGNIN IP (10/15min) ==="
Reset-RL
for ($i=1; $i -le 11; $i++) {
  $b = @{ email="t2$i$(Get-Random)@x.dev"; password='wrong' } | ConvertTo-Json
  $r = Hit 'http://localhost:3182/api/auth/signin' $b
  Write-Host ("  {0}: {1}  L={2} R={3}" -f $i, $r.Code, $r.Limit, $r.Rem)
}

Write-Host "`n=== T3 SIGNIN per-email (5/15min) ==="
Reset-RL
for ($i=1; $i -le 6; $i++) {
  $b = @{ email='victim@x.dev'; password='wrong' } | ConvertTo-Json
  $r = Hit 'http://localhost:3182/api/auth/signin' $b
  Write-Host ("  {0}: {1}  L={2} R={3}" -f $i, $r.Code, $r.Limit, $r.Rem)
}

Write-Host "`n=== T4 FORGOT (always 200, max 5/IP/h) ==="
Reset-RL
for ($i=1; $i -le 7; $i++) {
  $b = @{ email="t4$i$(Get-Random)@x.dev" } | ConvertTo-Json
  $r = Hit 'http://localhost:3182/api/auth/forgot-password' $b
  Write-Host ("  {0}: {1}" -f $i, $r.Code)
}
$cnt = & $psql -U flow182 -h localhost -p 5433 -d flow182 -c "SELECT COUNT(*) FROM rate_limits WHERE key LIKE 'auth:forgot:ip:%';" -t -A
Write-Host ("  rate_limits forgot ip count = {0} (expected 5)" -f $cnt.Trim())

Write-Host "`n=== T5 WAITLIST (10/IP/h) ==="
Reset-RL
for ($i=1; $i -le 12; $i++) {
  $b = @{ email="t5$i$(Get-Random)@x.dev" } | ConvertTo-Json
  $r = Hit 'http://localhost:3182/api/waitlist' $b
  Write-Host ("  {0}: {1}" -f $i, $r.Code)
}
$cnt2 = & $psql -U flow182 -h localhost -p 5433 -d flow182 -c "SELECT COUNT(*) FROM rate_limits WHERE key LIKE 'waitlist:%';" -t -A
Write-Host ("  rate_limits waitlist count = {0} (expected 10)" -f $cnt2.Trim())

Write-Host "`n=== Done ==="
