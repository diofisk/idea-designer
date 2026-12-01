; Additions to the Windows installer that electron-builder generates (package.json, build.nsis.include).
;
; One extra page, "Choose your AI tools": Idea Designer has no model of its own and runs Claude Code, Codex CLI or
; OpenCode on the person's computer. The page asks which ones to install. After the app's own files are copied,
; the ticked ones are installed by resources\setup-tools.ps1 in a window the person can watch, each with its
; vendor's own installer. The installer itself downloads nothing.
;
; A second page asks whether to put a shortcut on the desktop (2026-11-19, the author: "add a checkbox if they want to
; install a shortcut on desktop"), ticked at first. electron-builder's own desktop shortcut is off (package.json,
; createDesktopShortcut), so this checkbox is the only thing that makes one; an update keeps whatever is there.

!macro customPageAfterChangeDir
  !include nsDialogs.nsh

  Var ToolsDialog
  Var ToolsClaudeBox
  Var ToolsCodexBox
  Var ToolsOpenCodeBox
  Var ToolsClaude
  Var ToolsCodex
  Var ToolsOpenCode
  Var ShortcutBox
  Var Shortcut

  Page custom toolsPageCreate toolsPageLeave
  Page custom shortcutPageCreate shortcutPageLeave

  Function shortcutPageCreate
    ${if} ${isUpdated}
      Abort
    ${endif}
    !insertmacro MUI_HEADER_TEXT "Shortcut" "Where you want to find Idea Designer."
    nsDialogs::Create 1018
    Pop $0
    ${if} $0 == error
      Abort
    ${endif}
    ${NSD_CreateCheckbox} 0 0 100% 12u "Create a desktop shortcut"
    Pop $ShortcutBox
    ${NSD_CreateLabel} 12u 14u 96% 20u "Idea Designer is always in the Start menu too."
    Pop $0
    ; First time on this page: ticked. Coming back with Back keeps the person's choice.
    ${if} $Shortcut == ""
      StrCpy $Shortcut ${BST_CHECKED}
    ${endif}
    ${NSD_SetState} $ShortcutBox $Shortcut
    nsDialogs::Show
  FunctionEnd

  Function shortcutPageLeave
    ${NSD_GetState} $ShortcutBox $Shortcut
  FunctionEnd

  Function toolsPageCreate
    ; An update keeps whatever is already on the computer.
    ${if} ${isUpdated}
      Abort
    ${endif}

    !insertmacro MUI_HEADER_TEXT "Choose your AI tools" "Idea Designer runs one of these on your computer, with your own account."
    nsDialogs::Create 1018
    Pop $ToolsDialog
    ${if} $ToolsDialog == error
      Abort
    ${endif}

    ${NSD_CreateLabel} 0 0 100% 26u "Idea Designer has no AI model of its own. Tick the tools to install now; each uses its own installer and your own account, and that account is the one billed. You can add the others later from Settings."
    Pop $0

    ${NSD_CreateCheckbox} 0 32u 100% 11u "Claude Code (recommended)"
    Pop $ToolsClaudeBox
    ${NSD_CreateLabel} 12u 44u 96% 10u "Needs a paid Claude plan (Pro, Max, Team or Enterprise) or an Anthropic API key."
    Pop $0

    ${NSD_CreateCheckbox} 0 60u 100% 11u "Codex CLI"
    Pop $ToolsCodexBox
    ${NSD_CreateLabel} 12u 72u 96% 10u "Needs a ChatGPT plan that includes Codex."
    Pop $0

    ${NSD_CreateCheckbox} 0 88u 100% 11u "OpenCode"
    Pop $ToolsOpenCodeBox
    ${NSD_CreateLabel} 12u 100u 96% 10u "Its own models are free and need no account. Also installs Node.js when it is missing."
    Pop $0

    ${NSD_CreateLabel} 0 118u 100% 18u "A tool that is already on this computer is left as it is. When the files are copied, a window opens that installs what you ticked and offers to sign you in."
    Pop $0

    ; First time on this page: Claude Code ticked. Coming back with Back keeps the person's choices.
    ${if} $ToolsClaude == ""
      StrCpy $ToolsClaude ${BST_CHECKED}
    ${endif}
    ${NSD_SetState} $ToolsClaudeBox $ToolsClaude
    ${NSD_SetState} $ToolsCodexBox $ToolsCodex
    ${NSD_SetState} $ToolsOpenCodeBox $ToolsOpenCode

    nsDialogs::Show
  FunctionEnd

  Function toolsPageLeave
    ${NSD_GetState} $ToolsClaudeBox $ToolsClaude
    ${NSD_GetState} $ToolsCodexBox $ToolsCodex
    ${NSD_GetState} $ToolsOpenCodeBox $ToolsOpenCode
  FunctionEnd
!macroend

!macro customInstall
  ; The desktop shortcut, when the page asked for one; an update or a silent install adds none.
  ${if} $Shortcut == ${BST_CHECKED}
    CreateShortCut "$DESKTOP\Idea Designer.lnk" "$INSTDIR\${APP_EXECUTABLE_FILENAME}" "" "$INSTDIR\${APP_EXECUTABLE_FILENAME}" 0
  ${endif}
  ; A silent install has shown no page, so it installs no tools.
  ${ifNot} ${Silent}
    StrCpy $1 ""
    ${if} $ToolsClaude == ${BST_CHECKED}
      StrCpy $1 "$1 -Claude"
    ${endif}
    ${if} $ToolsCodex == ${BST_CHECKED}
      StrCpy $1 "$1 -Codex"
    ${endif}
    ${if} $ToolsOpenCode == ${BST_CHECKED}
      StrCpy $1 "$1 -OpenCode"
    ${endif}
    ${if} $1 != ""
      ; As the person at the desk, not as the administrator an all-users install runs as: the tools go into
      ; their own profile. -ExecutionPolicy Bypass covers this one window only; Windows refuses script files otherwise.
      ${StdUtils.ExecShellAsUser} $0 "powershell.exe" "open" '-NoExit -ExecutionPolicy Bypass -File "$INSTDIR\resources\setup-tools.ps1"$1'
    ${endif}
  ${endif}
!macroend

!macro customUnInstall
  ; The desktop shortcut goes with the app. An update runs the old uninstaller too: then it stays where it is.
  ${ifNot} ${isUpdated}
    Delete "$DESKTOP\Idea Designer.lnk"
  ${endif}
!macroend
