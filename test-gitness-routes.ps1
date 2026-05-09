#!/usr/bin/env pwsh
# Descobrir rotas corretas do Gitness

Write-Host "`n=== DESCOBRINDO ROTAS DO GITNESS ===" -ForegroundColor Cyan

# Login
$loginBody = '{"login_identifier":"flow182admin","password":"Flow182@2026"}'
$token = (Invoke-WebRequest -Uri "http://localhost:3000/api/v1/login" -Method POST -Body $loginBody -Headers @{"Content-Type"="application/json"} -UseBasicParsing | ConvertFrom-Json).access_token
$h = @{"Authorization"="Bearer $token"; "Content-Type"="application/json"}

Write-Host "✅ Token obtido`n" -ForegroundColor Green

# Testar várias rotas
$routes = @(
    @{Method="GET"; Path="/api/v1/user/memberships"; Name="User Memberships"},
    @{Method="GET"; Path="/api/v1/spaces?query="; Name="List Spaces (query)"},
    @{Method="GET"; Path="/api/v1/spaces?page=1&limit=100"; Name="List Spaces (paginated)"},
    @{Method="GET"; Path="/api/v1/repos?page=1&limit=100"; Name="List Repos (paginated)"},
    @{Method="GET"; Path="/api/v1/user/repos?page=1&limit=100"; Name="User Repos"},
    @{Method="GET"; Path="/api/v1/account/spaces"; Name="Account Spaces"}
)

foreach ($route in $routes) {
    Write-Host "$($route.Method) $($route.Path)" -ForegroundColor Yellow
    Write-Host "   ($($route.Name))" -ForegroundColor Gray
    
    try {
        $result = Invoke-RestMethod -Uri "http://localhost:3000$($route.Path)" -Method $route.Method -Headers $h
        Write-Host "   ✅ Success!" -ForegroundColor Green
        
        if ($result) {
            if ($result.GetType().Name -eq "Object[]" -or $result.GetType().Name.Contains("List")) {
                Write-Host "   Count: $($result.Count)" -ForegroundColor Cyan
                if ($result.Count -gt 0) {
                    Write-Host "   First item: $($result[0] | ConvertTo-Json -Compress -Depth 1)" -ForegroundColor Gray
                }
            } else {
                Write-Host "   Result: $($result | ConvertTo-Json -Compress -Depth 1)" -ForegroundColor Cyan
            }
        }
    } catch {
        $status = $_.Exception.Response.StatusCode.value__
        Write-Host "   ❌ $status $($_.Exception.Message)" -ForegroundColor Red
    }
    
    Write-Host ""
}

Write-Host ""
