# Turns lines into WAV files with the Windows voices (Windows.Media.SpeechSynthesis).
# Input: a JSON file of [{ "file": "...wav", "text": "...", "voice": "Zira", "rate": 1.0, "pitch": 1.0 }].
# Output: one WAV per line, written next to the paths given.
param([Parameter(Mandatory = $true)][string]$Jobs)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null = [Windows.Media.SpeechSynthesis.SpeechSynthesizer, Windows.Media.SpeechSynthesis, ContentType = WindowsRuntime]
$null = [Windows.Media.SpeechSynthesis.SpeechSynthesisStream, Windows.Media.SpeechSynthesis, ContentType = WindowsRuntime]

# WinRT async calls need AsTask() to be awaited from PowerShell.
$asTask = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
  $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1'
} | Select-Object -First 1
$asStream = $asTask.MakeGenericMethod([Windows.Media.SpeechSynthesis.SpeechSynthesisStream])

$synth = New-Object Windows.Media.SpeechSynthesis.SpeechSynthesizer
$voices = [Windows.Media.SpeechSynthesis.SpeechSynthesizer]::AllVoices

foreach ($job in (Get-Content -Raw -Encoding UTF8 $Jobs | ConvertFrom-Json)) {
  $voice = $voices | Where-Object { $_.DisplayName -like "*$($job.voice)*" } | Select-Object -First 1
  if (-not $voice) { throw "No Windows voice named $($job.voice)" }
  $synth.Voice = $voice
  $synth.Options.SpeakingRate = [double]$job.rate
  $synth.Options.AudioPitch = [double]$job.pitch
  $task = $asStream.Invoke($null, @($synth.SynthesizeTextToStreamAsync([string]$job.text)))
  $stream = $task.GetAwaiter().GetResult()
  $in = [System.IO.WindowsRuntimeStreamExtensions]::AsStreamForRead($stream)
  $out = [System.IO.File]::Create($job.file)
  try { $in.CopyTo($out) } finally { $out.Close(); $in.Close() }
}
