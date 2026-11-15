# Evac offline launcher, second way (pure PowerShell, no compiling): a small web server on the loopback address.
# Written by Friend A (Round 10 QA) and adapted to start from start.bat. Used only when serve.ps1 cannot start.
# Settings come from environment variables: EVAC_ROOT (folder with index.html), EVAC_PORT (default 5180), EVAC_NOOPEN=1.
# Exit code 9 means "could not start". Keep this file plain ASCII.
trap { Write-Host $_.Exception.Message; exit 9 }
$Port = 5180
if ($env:EVAC_PORT -match "^[0-9]+$") { $Port = [int]$env:EVAC_PORT }
$NoOpen = ($env:EVAC_NOOPEN -eq "1")
$ErrorActionPreference = 'Stop'
$root = [IO.Path]::GetFullPath($env:EVAC_ROOT)
$separator = [IO.Path]::DirectorySeparatorChar
$prefix = $root.TrimEnd($separator) + $separator
if (-not [IO.File]::Exists((Join-Path $root 'index.html'))) {
  throw 'Extract all Evac files before opening the launcher.'
}
if ($Port -lt 1024 -or $Port -gt 65520) { throw 'Choose a port from 1024 through 65520.' }
$types = @{
 '.html'='text/html; charset=utf-8'; '.js'='text/javascript; charset=utf-8'
 '.json'='application/json; charset=utf-8'; '.css'='text/css; charset=utf-8'
 '.svg'='image/svg+xml'; '.png'='image/png'; '.jpg'='image/jpeg'; '.jpeg'='image/jpeg'
 '.webp'='image/webp'; '.ogg'='audio/ogg'; '.mp3'='audio/mpeg'; '.wav'='audio/wav'
 '.glb'='model/gltf-binary'; '.woff2'='font/woff2'; '.woff'='font/woff'
 '.txt'='text/plain; charset=utf-8'; '.gz'='application/gzip'; '.wasm'='application/wasm'
}
function Send-Header($stream, [int]$code, [string]$label, [long]$length, [string]$type, [string]$extra = '') {
  $headers = "HTTP/1.1 $code $label" + "`r`nContent-Length: $length`r`nContent-Type: $type`r`n"
  $headers += "X-Content-Type-Options: nosniff`r`nCache-Control: no-cache`r`nConnection: close`r`n"
  if ($extra) { $headers += $extra + "`r`n" }
  $bytes = [Text.Encoding]::ASCII.GetBytes($headers + "`r`n")
  $stream.Write($bytes, 0, $bytes.Length)
}
function Read-Header($stream) {
  $buffer = New-Object 'byte[]' 16384
  $count = 0
  while ($count -lt $buffer.Length) {
    $value = $stream.ReadByte()
    if ($value -lt 0) { return $null }
    $buffer[$count] = $value
    $count++
    if ($count -ge 4 -and $buffer[$count-4] -eq 13 -and $buffer[$count-3] -eq 10 -and
        $buffer[$count-2] -eq 13 -and $buffer[$count-1] -eq 10) {
      return [Text.Encoding]::ASCII.GetString($buffer, 0, $count)
    }
  }
  return $null
}
function Send-File($stream, [string]$verb, [string]$encoded, [string]$range) {
  $path = [Uri]::UnescapeDataString(($encoded -split '\?', 2)[0]).TrimStart('/')
  if ($path -match '[\\:\x00-\x1f]' -or ($path -split '/') -contains '..') {
    Send-Header $stream 403 'Forbidden' 0 'text/plain'
    return
  }
  if (-not $path -or $path.EndsWith('/')) { $path += 'index.html' }
  $file = [IO.Path]::GetFullPath((Join-Path $root $path))
  if (-not $file.StartsWith($prefix, [StringComparison]::OrdinalIgnoreCase) -or -not [IO.File]::Exists($file)) {
    Send-Header $stream 404 'Not Found' 0 'text/plain'
    return
  }
  $type = $types[[IO.Path]::GetExtension($file).ToLowerInvariant()]
  if (-not $type) { $type = 'application/octet-stream' }
  $source = [IO.File]::OpenRead($file)
  try {
    $size = $source.Length
    [long]$start = 0
    [long]$end = $size - 1
    $extra = 'Accept-Ranges: bytes'
    $number = 200
    $label = 'OK'
    if ($range) {
      if ($range -notmatch '^bytes=(\d{0,15})-(\d{0,15})$' -or (-not $Matches[1] -and -not $Matches[2])) {
        Send-Header $stream 416 'Range Not Satisfiable' 0 'text/plain' "Content-Range: bytes */$size"
        return
      }
      if ($Matches[1]) {
        $start = [long]$Matches[1]
        if ($Matches[2]) { $end = [Math]::Min($end, [long]$Matches[2]) }
      } else { $start = [Math]::Max(0, $size - [long]$Matches[2]) }
      if ($start -gt $end -or $start -ge $size) {
        Send-Header $stream 416 'Range Not Satisfiable' 0 'text/plain' "Content-Range: bytes */$size"
        return
      }
      $extra += "`r`nContent-Range: bytes $start-$end/$size"
      $number = 206
      $label = 'Partial Content'
    }
    $remaining = $end - $start + 1
    Send-Header $stream $number $label $remaining $type $extra
    if ($verb -eq 'HEAD') { return }
    $source.Position = $start
    $chunk = New-Object 'byte[]' 65536
    while ($remaining -gt 0) {
      $read = $source.Read($chunk, 0, [int][Math]::Min($chunk.Length, $remaining))
      if ($read -le 0) { break }
      $stream.Write($chunk, 0, $read)
      $remaining -= $read
    }
  } finally { $source.Dispose() }
}
$listener = $null
for ($i = 0; $i -lt 16; $i++) {
  $candidate = $Port + $i
  $tryListener = [Net.Sockets.TcpListener]::new([Net.IPAddress]::Loopback, $candidate)
  try { $tryListener.Start(); $listener = $tryListener; break }
  catch [Net.Sockets.SocketException] {
    $tryListener.Stop()
    if ($_.Exception.SocketErrorCode -ne [Net.Sockets.SocketError]::AddressAlreadyInUse) { throw }
  }
}
if (-not $listener) { throw 'All 16 local ports are busy. Close another Evac window and try again.' }
$url = "http://127.0.0.1:$candidate/"
Write-Host "Evac is running at $url"
Write-Host 'Keep this window open while playing. Press Ctrl+C to stop.'
if (-not $NoOpen) {
  try { Start-Process $url } catch { Write-Host "Open $url in your browser." }
}
try {
  while ($true) {
    if (-not $listener.Pending()) { Start-Sleep -Milliseconds 35; continue }
    $client = $listener.AcceptTcpClient()
    try {
      $client.ReceiveTimeout = 1200
      $client.SendTimeout = 3000
      $stream = $client.GetStream()
      $request = Read-Header $stream
      if (-not $request) { continue }
      $lines = $request -split "`r`n"
      if ($lines[0] -notmatch '^(GET|HEAD) (/[^ ]*) HTTP/1\.[01]$') {
        Send-Header $stream 405 'Method Not Allowed' 0 'text/plain' 'Allow: GET, HEAD'
        continue
      }
      $verb = $Matches[1]
      $target = $Matches[2]
      $range = ''
      foreach ($line in $lines) { if ($line -match '^Range:\s*(.*)') { $range = $Matches[1]; break } }
      Send-File $stream $verb $target $range
    } catch [IO.IOException] {
      # The browser may close or abandon a connection.
    } catch [System.ArgumentException] {
      if ($stream) { Send-Header $stream 400 'Bad Request' 0 'text/plain' }
    } finally { $client.Dispose() }
  }
} finally { $listener.Stop() }
