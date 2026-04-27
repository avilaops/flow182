$env:PGPASSWORD='flow182_dev'
& 'C:\Program Files\PostgreSQL\18\bin\psql.exe' -U flow182 -h localhost -p 5433 -d flow182 -c "DELETE FROM rate_limits;"
$email1 = "rl1$(Get-Random)@x.dev"
$body1 = @{ email=$email1; password='abcdef'; name='X' } | ConvertTo-Json
Write-Host "Calling signup with $email1"
try { 
  $r = Invoke-WebRequest -Uri http://localhost:3182/api/auth/signup -Method POST -ContentType 'application/json' -Body $body1 -UseBasicParsing
  Write-Host "STATUS: $($r.StatusCode)"
  Write-Host "---HEADERS---"
  $r.Headers.GetEnumerator() | ForEach-Object { Write-Host "  $($_.Key): $($_.Value -join ',')" }
  Write-Host "---BODY---"
  Write-Host $r.Content
} catch {
  Write-Host "FAILED: $($_.Exception.Response.StatusCode.value__)"
  try {
    $stream = $_.Exception.Response.GetResponseStream()
    $reader = New-Object System.IO.StreamReader($stream)
    Write-Host "Body: $($reader.ReadToEnd())"
  } catch { Write-Host "no body" }
  Write-Host "---HEADERS---"
  $_.Exception.Response.Headers | ForEach-Object { Write-Host "  $($_.Key): $($_.Value -join ',')" }
}
& 'C:\Program Files\PostgreSQL\18\bin\psql.exe' -U flow182 -h localhost -p 5433 -d flow182 -c "SELECT key, ts FROM rate_limits ORDER BY ts;"
