$env:PGPASSWORD='flow182_dev'
$psql = 'C:\Program Files\PostgreSQL\18\bin\psql.exe'
$base = 'http://localhost:3182'

function Post-Json($url, $body) {
  try {
    $r = Invoke-WebRequest -Uri $url -Method POST -ContentType 'application/json' -Body ($body | ConvertTo-Json) -UseBasicParsing -TimeoutSec 10
    return [pscustomobject]@{ Status=$r.StatusCode; Body=$r.Content; Headers=$r.Headers }
  } catch {
    $resp = $_.Exception.Response
    $code = $null; $body=''
    if ($resp) {
      $code = [int]$resp.StatusCode
      try {
        $s = $resp.GetResponseStream(); $sr = New-Object IO.StreamReader($s); $body = $sr.ReadToEnd()
      } catch {}
    }
    return [pscustomobject]@{ Status=$code; Body=$body; Headers=$null }
  }
}

$results = @{}

$codes = @()
for ($i=0; $i -lt 6; $i++) {
  $email = "rl$i$(Get-Random)@x.dev"
  $r = Post-Json "$base/api/auth/signup" @{ email=$email; password='abcdef'; name='X' }
  $codes += $r.Status
}
Write-Host "T1 codes: $($codes -join ',')"
$t1 = ($codes[0..4] | ForEach-Object { $_ -in 200,201,409 } | Where-Object { -not $_ }).Count -eq 0 -and $codes[5] -eq 429
$results['T1'] = $t1

& $psql -U flow182 -h localhost -p 5433 -d flow182 -c "DELETE FROM rate_limits WHERE key LIKE 'auth:signin:%';" | Out-Null
$codes = @()
for ($i=0; $i -lt 11; $i++) {
  $email = "ne$(Get-Random)@x.dev"
  $r = Post-Json "$base/api/auth/signin" @{ email=$email; password='wrong' }
  $codes += $r.Status
}
Write-Host "T2 codes: $($codes -join ',')"
$t2 = (($codes[0..9] | Where-Object { $_ -ne 401 }).Count -eq 0) -and $codes[10] -eq 429
$results['T2'] = $t2

& $psql -U flow182 -h localhost -p 5433 -d flow182 -c "DELETE FROM rate_limits WHERE key LIKE 'auth:signin:%';" | Out-Null
$codes = @(); $lastBody=''
for ($i=0; $i -lt 6; $i++) {
  $r = Post-Json "$base/api/auth/signin" @{ email='victim@x.dev'; password='wrong' }
  $codes += $r.Status
  $lastBody = $r.Body
}
Write-Host "T3 codes: $($codes -join ',')"
Write-Host "T3 lastBody: $lastBody"
$t3 = (($codes[0..4] | Where-Object { $_ -ne 401 }).Count -eq 0) -and $codes[5] -eq 429 -and ($lastBody -match 'bloqueada')
$results['T3'] = $t3

& $psql -U flow182 -h localhost -p 5433 -d flow182 -c "DELETE FROM rate_limits WHERE key LIKE 'auth:forgot:%';" | Out-Null
$codes = @()
for ($i=0; $i -lt 7; $i++) {
  $email = "fp$(Get-Random)@x.dev"
  $r = Post-Json "$base/api/auth/forgot-password" @{ email=$email }
  $codes += $r.Status
}
Write-Host "T4 codes: $($codes -join ',')"
$cnt = (& $psql -U flow182 -h localhost -p 5433 -d flow182 -t -c "SELECT COUNT(*) FROM rate_limits WHERE key LIKE 'auth:forgot:ip:%';").Trim()
Write-Host "T4 forgot ip count: $cnt"
$t4 = (($codes | Where-Object { $_ -ne 200 }).Count -eq 0) -and $cnt -eq '5'
$results['T4'] = $t4

& $psql -U flow182 -h localhost -p 5433 -d flow182 -c "DELETE FROM rate_limits WHERE key LIKE 'waitlist:%';" | Out-Null
$codes = @()
for ($i=0; $i -lt 11; $i++) {
  $email = "wl$(Get-Random)@x.dev"
  $r = Post-Json "$base/api/waitlist" @{ email=$email }
  $codes += $r.Status
}
Write-Host "T5 codes: $($codes -join ',')"
$cnt = (& $psql -U flow182 -h localhost -p 5433 -d flow182 -t -c "SELECT COUNT(*) FROM rate_limits WHERE key LIKE 'waitlist:%';").Trim()
Write-Host "T5 waitlist count: $cnt"
$t5 = (($codes | Where-Object { $_ -ne 200 }).Count -eq 0) -and $cnt -eq '10'
$results['T5'] = $t5

& $psql -U flow182 -h localhost -p 5433 -d flow182 -c "DELETE FROM rate_limits WHERE key LIKE 'auth:signin:%';" | Out-Null
$r = Post-Json "$base/api/auth/signin" @{ email='hdrtest@x.dev'; password='wrong' }
$h = $r.Headers
$hasLimit = $false; $hasRem = $false
if ($h) {
  $hasLimit = $h.Keys -contains 'X-RateLimit-Limit'
  $hasRem = $h.Keys -contains 'X-RateLimit-Remaining'
}
Write-Host "T6 status=$($r.Status) hasLimit=$hasLimit hasRemaining=$hasRem"
if ($h) { $h.GetEnumerator() | Where-Object { $_.Key -like 'X-RateLimit*' } | ForEach-Object { Write-Host ("  " + $_.Key + ": " + $_.Value) } }
$t6 = $hasLimit -and $hasRem
$results['T6'] = $t6

Write-Host "=== SUMMARY ==="
foreach ($k in 'T1','T2','T3','T4','T5','T6') {
  Write-Host "$k $(if ($results[$k]) {'PASS'} else {'FAIL'})"
}
