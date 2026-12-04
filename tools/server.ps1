$ErrorActionPreference = 'Stop'

$port = 3000
$root = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$rootPrefix = $root.TrimEnd([System.IO.Path]::DirectorySeparatorChar) + [System.IO.Path]::DirectorySeparatorChar
$listener = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback, $port)
$mime = @{
  '.html' = 'text/html; charset=utf-8'
  '.js' = 'text/javascript; charset=utf-8'
  '.mjs' = 'text/javascript; charset=utf-8'
  '.css' = 'text/css; charset=utf-8'
  '.json' = 'application/json; charset=utf-8'
  '.webmanifest' = 'application/manifest+json; charset=utf-8'
  '.svg' = 'image/svg+xml'
  '.png' = 'image/png'
  '.webp' = 'image/webp'
  '.glb' = 'model/gltf-binary'
  '.gltf' = 'model/gltf+json'
  '.gz' = 'application/octet-stream'
  '.mp3' = 'audio/mpeg'
  '.ogg' = 'audio/ogg'
  '.wav' = 'audio/wav'
}
$crlf = [string][char]13 + [char]10

function Send-Response {
  param(
    [System.IO.Stream]$Stream,
    [string]$Status,
    [string]$ContentType,
    [byte[]]$Body
  )
  $header = 'HTTP/1.1 ' + $Status + $crlf +
    'Content-Type: ' + $ContentType + $crlf +
    'Content-Length: ' + $Body.Length + $crlf +
    'Cache-Control: no-cache' + $crlf +
    'X-Local-Game: Ultima Guardia' + $crlf +
    'Connection: close' + $crlf + $crlf
  $headerBytes = [System.Text.Encoding]::ASCII.GetBytes($header)
  $Stream.Write($headerBytes, 0, $headerBytes.Length)
  if ($Body.Length -gt 0) { $Stream.Write($Body, 0, $Body.Length) }
  $Stream.Flush()
}

try {
  $listener.Start()
} catch {
  Write-Host 'No se pudo abrir el puerto 3000. Puede estar ocupado por otro programa.'
  Read-Host 'Pulsa Enter para cerrar'
  exit 1
}

Write-Host 'Última Guardia está listo en http://127.0.0.1:3000'
Write-Host 'Cierra esta ventana para detener el servidor local.'

while ($true) {
  $client = $listener.AcceptTcpClient()
  try {
    $stream = $client.GetStream()
    $stream.ReadTimeout = 5000
    $reader = [System.IO.StreamReader]::new($stream, [System.Text.Encoding]::ASCII)
    $requestLine = $reader.ReadLine()
    while ($null -ne ($line = $reader.ReadLine()) -and $line.Length -gt 0) { }
    if ([string]::IsNullOrWhiteSpace($requestLine)) { continue }

    $parts = $requestLine.Split(' ')
    if ($parts.Length -lt 2 -or $parts[0] -notin @('GET', 'HEAD')) {
      $body = [System.Text.Encoding]::UTF8.GetBytes('Method not allowed')
      Send-Response $stream '405 Method Not Allowed' 'text/plain; charset=utf-8' $body
      continue
    }

    $urlPath = $parts[1]
    $queryIndex = $urlPath.IndexOf('?')
    if ($queryIndex -ge 0) { $urlPath = $urlPath.Substring(0, $queryIndex) }
    if ($urlPath -eq '/') { $urlPath = '/index.html' }
    $relative = [System.Uri]::UnescapeDataString($urlPath.TrimStart('/')).Replace('/', [System.IO.Path]::DirectorySeparatorChar)
    $file = [System.IO.Path]::GetFullPath((Join-Path $root $relative))
    if (-not $file.StartsWith($rootPrefix, [System.StringComparison]::OrdinalIgnoreCase)) {
      $body = [System.Text.Encoding]::UTF8.GetBytes('Forbidden')
      Send-Response $stream '403 Forbidden' 'text/plain; charset=utf-8' $body
      continue
    }
    if (-not [System.IO.File]::Exists($file)) {
      $body = [System.Text.Encoding]::UTF8.GetBytes('Not found')
      Send-Response $stream '404 Not Found' 'text/plain; charset=utf-8' $body
      continue
    }

    $extension = [System.IO.Path]::GetExtension($file).ToLowerInvariant()
    $contentType = $mime[$extension]
    if (-not $contentType) { $contentType = 'application/octet-stream' }
    $body = [System.IO.File]::ReadAllBytes($file)
    if ($parts[0] -eq 'HEAD') { $body = [byte[]]@() }
    Send-Response $stream '200 OK' $contentType $body
  } catch {
    try {
      $body = [System.Text.Encoding]::UTF8.GetBytes('Server error')
      Send-Response $stream '500 Internal Server Error' 'text/plain; charset=utf-8' $body
    } catch { }
  } finally {
    if ($null -ne $client) { $client.Close() }
  }
}
