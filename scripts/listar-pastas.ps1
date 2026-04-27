$pasta = "D:\Projetos\avilaops\platform"

# Pastas a ignorar
$ignorar = "node_modules|\.git|dist|build|out|\.next|coverage|bin|obj|\.cache"

Write-Output "`n===== $pasta ====="

$todasPastas = @($pasta) + (
    Get-ChildItem -Path $pasta -Recurse -Directory |
    Where-Object { $_.FullName -notmatch $ignorar } |
    Select-Object -Expand FullName
)

foreach ($dir in $todasPastas) {

    if ($dir -match $ignorar) { continue }

    Write-Output "`n$dir"

    Get-ChildItem -Path $dir -File |
    Where-Object { $_.FullName -notmatch $ignorar } |
    ForEach-Object {
        $tamanho = [math]::Round($_.Length / 1KB, 2)
        Write-Output "  $($_.Name) - ${tamanho} KB"
    }
}