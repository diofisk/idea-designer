# Installs the AI command-line tools Idea Designer can run, each with its vendor's own installer, then offers to
# sign in. Started by the Windows installer for the tools ticked on its "Choose your AI tools" page, in a window
# the person can watch. Idea Designer itself never sees a password: each sign-in is the tool's own.
#
# The install commands are the same ones the app's Settings uses (src/main/setup.ts); test/setup.test.ts fails
# when the two drift apart. Keep this file plain ASCII: Windows PowerShell reads a script without a byte-order mark
# in the system code page.
param(
  [switch]$Claude,
  [switch]$Codex,
  [switch]$OpenCode,
  # Print what would run and run nothing, treating every tool as missing.
  [switch]$DryRun
)

$ErrorActionPreference = 'Continue'
try { $Host.UI.RawUI.WindowTitle = 'Idea Designer setup' } catch {}

function Say($text, $color = 'Cyan') { Write-Host $text -ForegroundColor $color }

# A tool installed a moment ago is not on this window's PATH yet: read PATH again and add the usual folders.
function Update-Path {
  $machine = [Environment]::GetEnvironmentVariable('Path', 'Machine')
  $user = [Environment]::GetEnvironmentVariable('Path', 'User')
  $env:Path = "$machine;$user"
  foreach ($p in @("$env:USERPROFILE\.local\bin", "$env:APPDATA\npm", "$env:ProgramFiles\nodejs")) {
    if (($env:Path -split ';') -notcontains $p) { $env:Path += ";$p" }
  }
}

function Find-Tool($name) {
  if ($DryRun) { return $null }
  $c = Get-Command $name -ErrorAction SilentlyContinue | Select-Object -First 1
  if ($c) { return $c.Source }
  return $null
}

function Run($command) {
  Write-Host "  > $command"
  if ($DryRun) { return }
  try { Invoke-Expression $command } catch { Say "  That did not work: $($_.Exception.Message)" 'Red' }
}

function Ask($question) {
  if ($DryRun) { Write-Host "  ? $question"; return $false }
  $answer = Read-Host "$question [Y/n]"
  return ($answer -eq '' -or $answer -match '^[Yy]')
}

Update-Path
Say 'Idea Designer: setting up the AI tools you chose.'
Say 'Each one is installed by its own installer and runs with your own account.' 'Gray'
Write-Host ''

if ($Claude) {
  Say 'Claude Code'
  $found = Find-Tool 'claude'
  if ($found) { Write-Host "  Already installed: $found" }
  else { Run 'irm https://claude.ai/install.ps1 | iex'; Update-Path }
  Write-Host ''
}

if ($Codex) {
  Say 'Codex CLI'
  $found = Find-Tool 'codex'
  if ($found) { Write-Host "  Already installed: $found" }
  else { Run 'irm https://chatgpt.com/codex/install.ps1 | iex'; Update-Path }
  Write-Host ''
}

if ($OpenCode) {
  Say 'OpenCode'
  $found = Find-Tool 'opencode'
  if ($found) { Write-Host "  Already installed: $found" }
  else {
    if (-not (Find-Tool 'npm')) {
      Write-Host '  OpenCode installs through npm, which comes with Node.js.'
      if ($DryRun -or (Get-Command winget -ErrorAction SilentlyContinue)) {
        Write-Host '  Installing Node.js first.'
        Run 'winget install -e --id OpenJS.NodeJS.LTS --accept-source-agreements --accept-package-agreements'
        Update-Path
      }
    }
    if ($DryRun -or (Find-Tool 'npm')) { Run 'npm install -g opencode-ai@1'; Update-Path }
    else { Say '  Node.js is not on this computer. Install it from https://nodejs.org, then press Install in Idea Designer, under Settings.' 'Yellow' }
  }
  Write-Host ''
}

# Signing in: each tool opens its own sign-in, usually in the browser.
if ($Claude -and ($DryRun -or (Find-Tool 'claude'))) {
  if (-not $DryRun -and (Test-Path "$env:USERPROFILE\.claude\.credentials.json")) { Write-Host 'Claude Code: already signed in.' }
  elseif (Ask 'Sign in to Claude Code now? It needs a paid Claude plan and opens your browser.') { Run 'claude auth login' }
  elseif ($DryRun) { Run 'claude auth login' }
}
if ($Codex -and ($DryRun -or (Find-Tool 'codex'))) {
  $status = if ($DryRun) { 'Not logged in' } else { (& codex login status 2>&1 | Out-String) }
  if ($status -notmatch 'Not logged in') { Write-Host 'Codex CLI: already signed in.' }
  elseif (Ask 'Sign in to Codex now? It needs a ChatGPT plan that includes Codex and opens your browser.') { Run 'codex login' }
  elseif ($DryRun) { Run 'codex login' }
}
if ($OpenCode -and ($DryRun -or (Find-Tool 'opencode'))) {
  Write-Host 'OpenCode: its own opencode/* models are free and need no sign-in.'
}

Write-Host ''
Say 'Finished. Close this window and open Idea Designer.'
Say 'Anything that did not install can be installed later from Settings, in Idea Designer.' 'Gray'
