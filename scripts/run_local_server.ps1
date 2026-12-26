param(
    [int]$Port = 8080,
    [switch]$NoOpen
)

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot
$Prefix = "http://localhost:$Port/"

$MimeTypes = @{
    ".html" = "text/html; charset=utf-8"
    ".js"   = "application/javascript; charset=utf-8"
    ".json" = "application/json; charset=utf-8"
    ".css"  = "text/css; charset=utf-8"
    ".svg"  = "image/svg+xml"
    ".png"  = "image/png"
    ".jpg"  = "image/jpeg"
    ".ico"  = "image/x-icon"
    ".xml"  = "application/xml; charset=utf-8"
    ".md"   = "text/markdown; charset=utf-8"
}

$Listener = New-Object System.Net.HttpListener
$Listener.Prefixes.Add($Prefix)
$Listener.Start()

Write-Host "=====================================================" -ForegroundColor Cyan
Write-Host " El Briefing Global servido localmente" -ForegroundColor Green
Write-Host " URL: $Prefix" -ForegroundColor Yellow
Write-Host " Carpeta: $Root" -ForegroundColor Gray
Write-Host " Presiona Ctrl+C para detener." -ForegroundColor Gray
Write-Host "=====================================================" -ForegroundColor Cyan

if (-not $NoOpen) {
    Start-Process $Prefix
}

try {
    while ($Listener.IsListening) {
        $Context = $Listener.GetContext()
        $Req = $Context.Request
        $Res = $Context.Response
        try {
            $RelPath = [Uri]::UnescapeDataString($Req.Url.AbsolutePath.TrimStart("/"))
            if ([string]::IsNullOrWhiteSpace($RelPath)) {
                $RelPath = "index.html"
            }
            $FullPath = [System.IO.Path]::GetFullPath((Join-Path $Root $RelPath))
            $SafeRoot = [System.IO.Path]::GetFullPath($Root)

            if (-not $FullPath.StartsWith($SafeRoot, [System.StringComparison]::OrdinalIgnoreCase)) {
                $Res.StatusCode = 403
                $Bytes = [System.Text.Encoding]::UTF8.GetBytes("Forbidden")
                $Res.OutputStream.Write($Bytes, 0, $Bytes.Length)
            }
            elseif (Test-Path $FullPath -PathType Leaf) {
                $Ext = [System.IO.Path]::GetExtension($FullPath).ToLowerInvariant()
                $Res.ContentType = if ($MimeTypes.ContainsKey($Ext)) { $MimeTypes[$Ext] } else { "application/octet-stream" }
                $Res.Headers.Add("Cache-Control", "no-store")
                $Bytes = [System.IO.File]::ReadAllBytes($FullPath)
                $Res.ContentLength64 = $Bytes.Length
                $Res.StatusCode = 200
                $Res.OutputStream.Write($Bytes, 0, $Bytes.Length)
            }
            else {
                $Res.StatusCode = 404
                $Bytes = [System.Text.Encoding]::UTF8.GetBytes("Not Found")
                $Res.OutputStream.Write($Bytes, 0, $Bytes.Length)
            }
        }
        catch {
            $Res.StatusCode = 500
        }
        finally {
            $Res.OutputStream.Close()
        }
    }
}
finally {
    $Listener.Stop()
    $Listener.Close()
}
