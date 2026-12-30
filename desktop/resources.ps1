$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression.FileSystem
Add-Type -AssemblyName System.Drawing
$root = $env:CR_BUILD
$archive = [IO.Compression.ZipFile]::OpenRead($env:CR_SDK)
try {
    foreach ($item in @('lib/net462/Microsoft.Web.WebView2.Core.dll',
        'lib/net462/Microsoft.Web.WebView2.WinForms.dll',
        'runtimes/win-x64/native/WebView2Loader.dll', 'LICENSE.txt', 'NOTICE.txt')) {
        $entry = $archive.GetEntry($item)
        [IO.Compression.ZipFileExtensions]::ExtractToFile($entry,(Join-Path $root $entry.Name),$true)
    }
} finally { $archive.Dispose() }

$bmp = New-Object Drawing.Bitmap 128,128
$g = [Drawing.Graphics]::FromImage($bmp)
$g.SmoothingMode = 'AntiAlias'
$g.Clear([Drawing.Color]::FromArgb(7,20,32))
$orange = New-Object Drawing.SolidBrush ([Drawing.Color]::FromArgb(255,105,49))
$mint = New-Object Drawing.SolidBrush ([Drawing.Color]::FromArgb(103,255,220))
function Draw-Stripe($brush,[int[]]$coords) {
    [Drawing.Point[]]$points = for($i=0;$i -lt $coords.Length;$i+=2) {
        [Drawing.Point]::new($coords[$i],$coords[$i+1])
    }
    $g.FillPolygon($brush,$points)
}
Draw-Stripe $orange @(47,25,115,25,105,45,55,45,35,83,86,83,75,103,9,103,9,94)
Draw-Stripe $mint @(66,55,119,55,110,72,57,72)
$icon = [Drawing.Icon]::FromHandle($bmp.GetHicon())
$file = [IO.File]::Create((Join-Path $root 'game.ico'))
try { $icon.Save($file) } finally {
    $file.Dispose(); $icon.Dispose(); $g.Dispose(); $bmp.Dispose(); $orange.Dispose(); $mint.Dispose()
}
