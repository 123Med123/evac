# Evac offline launcher for Windows with NOTHING to install.
# A small web server written in C# is compiled on the spot by the .NET Framework that ships with every Windows 10/11
# (through Windows PowerShell 5.1). It serves the game folder on http://localhost:5180 and opens the browser.
# Settings come from environment variables so this file can be started without any execution-policy problems:
#   EVAC_ROOT   folder with index.html (required)
#   EVAC_PORT   first port to try (default 5180)
#   EVAC_NOOPEN set to 1 to not open the browser
# Exit code 9 means "could not start" (start.bat then tries another way). Keep this file plain ASCII.

$ErrorActionPreference = 'Stop'
$root = $env:EVAC_ROOT
if (-not $root -or -not (Test-Path -LiteralPath (Join-Path $root 'index.html'))) {
  Write-Host 'Could not find the game files (the "app" folder with index.html).'
  exit 9
}
$port = 5180
if ($env:EVAC_PORT -match '^\d+$') { $port = [int]$env:EVAC_PORT }

$source = @'
using System;
using System.Collections.Generic;
using System.IO;
using System.Net;
using System.Threading;

public static class EvacServer
{
    static string root;
    static HttpListener listener;
    static readonly Dictionary<string, string> Types = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase) {
        {".html","text/html; charset=utf-8"}, {".js","text/javascript; charset=utf-8"}, {".mjs","text/javascript; charset=utf-8"},
        {".css","text/css; charset=utf-8"}, {".json","application/json; charset=utf-8"}, {".svg","image/svg+xml"},
        {".png","image/png"}, {".jpg","image/jpeg"}, {".jpeg","image/jpeg"}, {".webp","image/webp"}, {".ico","image/x-icon"},
        {".ogg","audio/ogg"}, {".mp3","audio/mpeg"}, {".wav","audio/wav"}, {".glb","model/gltf-binary"},
        {".gltf","model/gltf+json"}, {".woff2","font/woff2"}, {".woff","font/woff"}, {".txt","text/plain; charset=utf-8"},
        {".wasm","application/wasm"}, {".webmanifest","application/manifest+json"}
    };

    public static int Start(string rootDir, int firstPort)
    {
        root = Path.GetFullPath(rootDir).TrimEnd('\\');
        for (int i = 0; i < 40; i++)
        {
            int p = firstPort + i;
            HttpListener h = new HttpListener();
            h.Prefixes.Add("http://localhost:" + p + "/");
            try { h.Start(); listener = h; var t = new Thread(Loop); t.IsBackground = true; t.Start(); return p; }
            catch (HttpListenerException) { try { h.Close(); } catch (Exception) { } }
        }
        return 0;
    }

    static void Loop()
    {
        while (listener.IsListening)
        {
            HttpListenerContext c;
            try { c = listener.GetContext(); } catch (Exception) { break; }
            ThreadPool.QueueUserWorkItem(Handle, c);
        }
    }

    static void Handle(object state)
    {
        HttpListenerContext c = (HttpListenerContext)state;
        try
        {
            string m = c.Request.HttpMethod;
            if (m != "GET" && m != "HEAD") { Finish(c, 405); return; }
            string rel = Uri.UnescapeDataString(c.Request.Url.AbsolutePath).Replace('/', '\\').TrimStart('\\');
            string file = Path.GetFullPath(Path.Combine(root, rel));
            if (file != root && !file.StartsWith(root + "\\", StringComparison.OrdinalIgnoreCase)) { Finish(c, 403); return; }
            if (Directory.Exists(file)) file = Path.Combine(file, "index.html");
            if (!File.Exists(file))
            {
                if (Path.GetExtension(file).Length > 0) { Finish(c, 404); return; }
                file = Path.Combine(root, "index.html");
            }
            string type;
            if (!Types.TryGetValue(Path.GetExtension(file), out type)) type = "application/octet-stream";
            using (FileStream fs = new FileStream(file, FileMode.Open, FileAccess.Read, FileShare.ReadWrite))
            {
                long len = fs.Length, from = 0, to = len - 1;
                int status = 200;
                string range = c.Request.Headers["Range"];
                if (range != null && range.StartsWith("bytes=") && len > 0)
                {
                    string[] parts = range.Substring(6).Split('-');
                    long a = 0, b = 0;
                    bool hasA = parts.Length > 0 && long.TryParse(parts[0], out a);
                    bool hasB = parts.Length > 1 && long.TryParse(parts[1], out b);
                    if (hasA) { from = a; if (hasB) to = Math.Min(b, len - 1); }
                    else if (hasB) { from = Math.Max(0, len - b); }
                    if (from > to || from >= len) { c.Response.AddHeader("Content-Range", "bytes */" + len); Finish(c, 416); return; }
                    status = 206;
                    c.Response.AddHeader("Content-Range", "bytes " + from + "-" + to + "/" + len);
                }
                long count = len == 0 ? 0 : to - from + 1;
                c.Response.StatusCode = status;
                c.Response.ContentType = type;
                c.Response.ContentLength64 = count;
                c.Response.AddHeader("Accept-Ranges", "bytes");
                c.Response.AddHeader("Cache-Control", "no-cache");
                if (m != "HEAD" && count > 0)
                {
                    fs.Seek(from, SeekOrigin.Begin);
                    byte[] buf = new byte[65536];
                    long left = count;
                    while (left > 0)
                    {
                        int n = fs.Read(buf, 0, (int)Math.Min(buf.Length, left));
                        if (n <= 0) break;
                        c.Response.OutputStream.Write(buf, 0, n);
                        left -= n;
                    }
                }
            }
            c.Response.OutputStream.Close();
        }
        catch (Exception) { try { c.Response.Abort(); } catch (Exception) { } }
    }

    static void Finish(HttpListenerContext c, int status)
    {
        c.Response.StatusCode = status;
        c.Response.ContentLength64 = 0;
        c.Response.OutputStream.Close();
    }
}
'@

try {
  Add-Type -TypeDefinition $source -Language CSharp
  $bound = [EvacServer]::Start($root, $port)
} catch {
  Write-Host ('Could not start the built-in server: ' + $_.Exception.Message)
  exit 9
}
if ($bound -eq 0) {
  Write-Host 'Could not open a local port for the game.'
  exit 9
}
$url = 'http://localhost:' + $bound + '/'
Write-Host ''
Write-Host '  Evac is running (no internet and nothing to install needed).'
Write-Host ('  Open ' + $url + ' in Chrome, Edge or Firefox.')
Write-Host '  Close this window to stop.'
Write-Host ''
if ($env:EVAC_NOOPEN -ne '1') { try { Start-Process $url } catch { } }
while ($true) { Start-Sleep -Seconds 1 }
