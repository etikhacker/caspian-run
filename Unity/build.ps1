param([string]$Editor = 'C:\Program Files\Unity\Hub\Editor\6000.7.1f1\Editor\Unity.exe')
$ErrorActionPreference = 'Stop'
if (!(Test-Path -LiteralPath $Editor)) { throw "Install Unity 6.7 LTS in Hub or specify -Editor" }
& "$PSScriptRoot\check.ps1"
$log = "$PSScriptRoot\Builds\Windows.log"
$arguments = @('-batchmode','-quit','-projectPath',('"' + $PSScriptRoot + '"'),'-buildTarget','Win64',
    '-executeMethod','CaspianBuild.Windows','-logFile',('"' + $log + '"'))
$job = Start-Process -FilePath $Editor -ArgumentList $arguments -WindowStyle Hidden -PassThru -Wait
if ($job.ExitCode -ne 0 -or !(Test-Path "$PSScriptRoot\Builds\Win64\CaspianRun.exe")) {
    Get-Content -LiteralPath $log -Tail 45
    throw "Build failed. Check $log"
}
Write-Output "$PSScriptRoot\Builds\Win64\CaspianRun.exe"
