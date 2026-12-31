$ErrorActionPreference = 'Stop'
Push-Location $PSScriptRoot
try {
    node prepare.mjs
    if ($LASTEXITCODE) { throw 'Asset generation failed' }
    New-Item -ItemType Directory -Force Builds | Out-Null
    & "$env:SystemRoot\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /out:Builds\Check.exe Checks\Check.cs Assets\Scripts\DriveModel.cs Assets\Scripts\RoadMap.cs
    if ($LASTEXITCODE) { throw 'C# compilation failed' }
    & .\Builds\Check.exe
    if ($LASTEXITCODE) { throw 'Data or driving test failed' }
} finally { Pop-Location }
