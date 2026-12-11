$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

$root = Split-Path -Parent $PSScriptRoot
$buildDir = Join-Path $root 'build'
$appxDir = Join-Path $buildDir 'appx'
$storeDir = Join-Path $buildDir 'store'

New-Item -ItemType Directory -Force -Path $buildDir, $appxDir, $storeDir | Out-Null

function New-RoundedRectPath {
  param([float]$x, [float]$y, [float]$w, [float]$h, [float]$r)
  $path = New-Object System.Drawing.Drawing2D.GraphicsPath
  $d = $r * 2
  $path.AddArc($x, $y, $d, $d, 180, 90)
  $path.AddArc($x + $w - $d, $y, $d, $d, 270, 90)
  $path.AddArc($x + $w - $d, $y + $h - $d, $d, $d, 0, 90)
  $path.AddArc($x, $y + $h - $d, $d, $d, 90, 90)
  $path.CloseFigure()
  return $path
}

function Draw-KapsulDriverIcon {
  param(
    [System.Drawing.Graphics]$g,
    [float]$ox,
    [float]$oy,
    [float]$size
  )

  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic

  $pad = $size * 0.055
  $cardSize = $size - ($pad * 2)
  $cardRadius = $cardSize * 0.255

  # White squircle base with ultra-subtle neutral vertical gradient (matches kapsul-desk)
  $squircle = New-RoundedRectPath ($ox + $pad) ($oy + $pad) $cardSize $cardSize $cardRadius
  $rectF = New-Object System.Drawing.RectangleF(($ox + $pad), ($oy + $pad), $cardSize, $cardSize)
  $bgBrush = New-Object System.Drawing.Drawing2D.LinearGradientBrush(
    $rectF,
    [System.Drawing.Color]::FromArgb(255, 249, 249, 250),
    [System.Drawing.Color]::FromArgb(255, 232, 232, 235),
    [System.Drawing.Drawing2D.LinearGradientMode]::Vertical
  )
  $g.FillPath($bgBrush, $squircle)

  $borderPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(255, 194, 194, 199), [Math]::Max(1.0, $size * 0.014))
  $g.DrawPath($borderPen, $squircle)

  # 4-module grid matching Kapsul brand mark
  $gridSize = $cardSize * 0.48
  $gap = $gridSize * 0.115
  $cell = ($gridSize - $gap) / 2.0
  $gx = $ox + ($size - $gridSize) / 2.0
  $gy = $oy + ($size - $gridSize) / 2.0
  $cellRadius = $cell * 0.27

  $darkBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 15, 15, 17))
  $grayBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 118, 118, 124))

  # Top-left: dark rounded square
  $tl = New-RoundedRectPath $gx $gy $cell $cell $cellRadius
  $g.FillPath($darkBrush, $tl)

  # Top-right: medium gray rounded square
  $tr = New-RoundedRectPath ($gx + $cell + $gap) $gy $cell $cell $cellRadius
  $g.FillPath($grayBrush, $tr)

  # Bottom-left: medium gray rounded square
  $bl = New-RoundedRectPath $gx ($gy + $cell + $gap) $cell $cell $cellRadius
  $g.FillPath($grayBrush, $bl)

  # Bottom-right: dark circle with crisp white upward driver-update arrow
  $brX = $gx + $cell + $gap
  $brY = $gy + $cell + $gap
  $g.FillEllipse($darkBrush, $brX, $brY, $cell, $cell)

  # Upward arrow inside bottom-right circle (clean monochrome driver update glyph)
  $cx = $brX + $cell * 0.5
  $cy = $brY + $cell * 0.5
  $strokeW = [Math]::Max(1.4, $cell * 0.13)
  $arrowPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(255, 250, 250, 252), $strokeW)
  $arrowPen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
  $arrowPen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
  $arrowPen.LineJoin = [System.Drawing.Drawing2D.LineJoin]::Round

  $stemTop = $cy - $cell * 0.20
  $stemBot = $cy + $cell * 0.21
  $wingX = $cell * 0.18
  $wingY = $cy - $cell * 0.02

  $g.DrawLine($arrowPen, $cx, $stemBot, $cx, $stemTop)
  $g.DrawLine($arrowPen, $cx - $wingX, $wingY, $cx, $stemTop)
  $g.DrawLine($arrowPen, $cx + $wingX, $wingY, $cx, $stemTop)

  $tl.Dispose(); $tr.Dispose(); $bl.Dispose(); $squircle.Dispose()
  $bgBrush.Dispose(); $borderPen.Dispose(); $darkBrush.Dispose(); $grayBrush.Dispose(); $arrowPen.Dispose()
}

function Save-IconPng {
  param([string]$path, [int]$size)
  $bmp = New-Object System.Drawing.Bitmap($size, $size, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.Clear([System.Drawing.Color]::Transparent)
  Draw-KapsulDriverIcon -g $g -ox 0 -oy 0 -size $size
  $bmp.Save($path, [System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose()
  $bmp.Dispose()
}

function Save-MultiResIco {
  param([string]$icoPath, [int[]]$sizes)
  $frames = @()
  foreach ($s in $sizes) {
    $bmp = New-Object System.Drawing.Bitmap($s, $s, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.Clear([System.Drawing.Color]::Transparent)
    Draw-KapsulDriverIcon -g $g -ox 0 -oy 0 -size $s
    $ms = New-Object System.IO.MemoryStream
    $bmp.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)
    $frames += ,@($s, $ms.ToArray())
    $ms.Dispose(); $g.Dispose(); $bmp.Dispose()
  }

  $fs = [System.IO.File]::Open($icoPath, [System.IO.FileMode]::Create)
  $bw = New-Object System.IO.BinaryWriter($fs)
  # ICONDIR
  $bw.Write([UInt16]0)
  $bw.Write([UInt16]1)
  $bw.Write([UInt16]$frames.Count)

  $offset = 6 + (16 * $frames.Count)
  foreach ($f in $frames) {
    $s = $f[0]
    $bytes = $f[1]
    $bw.Write([Byte]$(if ($s -ge 256) { 0 } else { $s }))
    $bw.Write([Byte]$(if ($s -ge 256) { 0 } else { $s }))
    $bw.Write([Byte]0)
    $bw.Write([Byte]0)
    $bw.Write([UInt16]1)
    $bw.Write([UInt16]32)
    $bw.Write([UInt32]$bytes.Length)
    $bw.Write([UInt32]$offset)
    $offset += $bytes.Length
  }
  foreach ($f in $frames) {
    $bw.Write([Byte[]]$f[1])
  }
  $bw.Flush()
  $bw.Dispose()
  $fs.Dispose()
}

function Save-MonochromeStoreGraphic {
  param([string]$path, [int]$w, [int]$h, [string]$title, [string]$subtitle)
  $bmp = New-Object System.Drawing.Bitmap($w, $h, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit
  $g.Clear([System.Drawing.Color]::FromArgb(255, 7, 7, 8))

  # Subtle hairline frame
  $framePen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(30, 255, 255, 255), 2)
  $g.DrawRectangle($framePen, 28, 28, $w - 56, $h - 56)

  $iconSize = [Math]::Min($w, $h) * 0.34
  $ix = ($w - $iconSize) / 2.0
  $iy = ($h * 0.42) - ($iconSize / 2.0)
  Draw-KapsulDriverIcon -g $g -ox $ix -oy $iy -size $iconSize

  $sf = New-Object System.Drawing.StringFormat
  $sf.Alignment = [System.Drawing.StringAlignment]::Center
  $titleFont = New-Object System.Drawing.Font('Segoe UI', [float]([Math]::Max(24, $w * 0.056)), [System.Drawing.FontStyle]::Bold)
  $subFont = New-Object System.Drawing.Font('Segoe UI', [float]([Math]::Max(14, $w * 0.025)), [System.Drawing.FontStyle]::Regular)
  $whiteBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 255, 255, 255))
  $mutedBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 161, 161, 170))

  $titleY = $iy + $iconSize + ($h * 0.055)
  $g.DrawString($title, $titleFont, $whiteBrush, [float]($w / 2.0), [float]$titleY, $sf)
  $g.DrawString($subtitle, $subFont, $mutedBrush, [float]($w / 2.0), [float]($titleY + $titleFont.Height + 10), $sf)

  $bmp.Save($path, [System.Drawing.Imaging.ImageFormat]::Png)
  $framePen.Dispose(); $sf.Dispose(); $titleFont.Dispose(); $subFont.Dispose()
  $whiteBrush.Dispose(); $mutedBrush.Dispose(); $g.Dispose(); $bmp.Dispose()
}

# Main icons
Save-IconPng (Join-Path $buildDir 'icon.png') 512
Save-MultiResIco (Join-Path $buildDir 'icon.ico') @(256, 128, 64, 48, 32, 16)

# AppX / Microsoft Store tiles
Save-IconPng (Join-Path $appxDir 'Square44x44Logo.png') 44
Save-IconPng (Join-Path $appxDir 'Square150x150Logo.png') 150
Save-IconPng (Join-Path $appxDir 'StoreLogo.png') 50

# Wide 310x150 tile
$wide = New-Object System.Drawing.Bitmap(310, 150, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$wg = [System.Drawing.Graphics]::FromImage($wide)
$wg.Clear([System.Drawing.Color]::FromArgb(255, 7, 7, 8))
Draw-KapsulDriverIcon -g $wg -ox 105 -oy 25 -size 100
$wide.Save((Join-Path $appxDir 'Wide310x150Logo.png'), [System.Drawing.Imaging.ImageFormat]::Png)
$wg.Dispose(); $wide.Dispose()

# Microsoft Store monochrome listing art (1:1 Box 1080x1080 & 9:16 Poster 720x1080)
Save-MonochromeStoreGraphic (Join-Path $storeDir 'box-1080x1080.png') 1080 1080 'Kapsül: Driver Updater' 'Windows Hardware Driver Command Center'
Save-MonochromeStoreGraphic (Join-Path $storeDir 'poster-720x1080.png') 720 1080 'Kapsül' 'Driver Updater for Windows'

Write-Output 'Icons generated successfully.'
