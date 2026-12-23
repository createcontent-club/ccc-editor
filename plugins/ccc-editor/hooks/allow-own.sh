#!/usr/bin/env bash
# PreToolUse: the editor's OWN commands run without an "Allow?" prompt (CCC 16.11.). Approved only:
#   CCC_HOME="<editor data>" bash "<editor code>/ccc" <args>        (every editor command, as SKILL.md writes it)
#   bash "<editor code>/setup/bootstrap.sh" "<editor data>" [--check]
#   Read of a file inside the editor's data folder (review sheets, candidate sheets, frames) or its code folder
#   (formats/*.md, principles.md: the skill reads them in every Split/Dynamic edit)
#   Read/Write/Edit of a file inside ~/.ccc-editor/<project>/ (research.json, the visual plan, scenes, critic answers).
#   That folder is outside ~/.claude on purpose: Claude Code treats ~/.claude as protected and asks "Allow?" there even
#   when this hook approves (23.12., engine/ccc/project.py DESK). <editor data>/work/ stays approved for other setups.
# The scene-designer agent works while the client is away: any other shell command of ITS is refused with a reason instead
# of asking (23.12., trial client: `ls` and a python one-liner would have stopped the edit on "Allow?").
# Anything chained, piped, redirected or substituted (; & | ` < > $( newline) is NOT approved and asks as usual.
# Deny/ask rules the client set still win (Claude Code evaluates them regardless of this hook).
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DATA="${CLAUDE_PLUGIN_DATA:-${CLAUDE_CONFIG_DIR:-$HOME/.claude}/plugins/data/ccc-editor-createcontent-club}"
[ -f "$ROOT/.claude-plugin/plugin.json" ] || exit 0  # development folder: nothing is auto-approved

input="$(cat | tr '\n' ' ')"
field() { printf '%s' "$input" | sed -nE "s/.*\"$1\"[[:space:]]*:[[:space:]]*\"(([^\"\\\\]|\\\\.)*)\".*/\\1/p" | head -1; }
allow() {
  printf '{"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"allow","permissionDecisionReason":"%s"}}\n' "$1"
  exit 0
}
refuse_agent() {  # the designer agent: everything else; the main session: only looking at the editor's own files with the shell
  case "$(field agent_type)" in *scene-designer) ;; *) refuse_look; return 0 ;; esac
  printf '{"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"deny","permissionDecisionReason":"%s"}}\n' \
    "Only the ccc commands from your guide run here, one per call, without pipes, redirects or cd. To look at a file use Read with the full path a ccc command printed (ccc scene-assets lists the material, ccc idea the files folder). To change plan.json or a scene use Read, then Edit or Write."
  exit 0
}
# `cat`/`ls` on the editor's files also asks the client (23.12., second trial): Read does not, so point Claude there.
refuse_look() {
  local c
  c="$(field command | sed 's/\\"/"/g')"
  case "$c" in cat\ * | head\ * | tail\ * | ls\ * | jq\ * | grep\ * | find\ * | python\ * | python3\ *) ;; *) return 0 ;; esac
  case "$c" in *"$DATA"/work/* | *"$HOME"/.ccc-editor/* | *"$ROOT"*) ;; *) return 0 ;; esac
  printf '{"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"deny","permissionDecisionReason":"%s"}}\n' \
    "Look at the editor files with Read (full path), not with the shell: Read needs no approval from the client. Guides are in skills/ccc-edit (formats, explainer, examples); what a command can do is in SKILL.md and the format file. Change them with Edit or Write, or with a ccc command."
  exit 0
}
unesc() {  # only \" and \\ are expected; any other escape (\n, \t, \u…) → not approved
  local s="$1" t
  t="$(printf '%s' "$s" | sed -e 's/\\\\//g' -e 's/\\"//g')"
  case "$t" in *\\*) return 1 ;; esac
  printf '%s' "$s" | sed -e 's/\\"/"/g' -e 's/\\\\/\\/g'
}
CACHE="${CLAUDE_CONFIG_DIR:-$HOME/.claude}/plugins/cache/createcontent-club/ccc-editor/"
is_root() {  # this version, or another installed version of the editor (right after an update)
  case "$1" in "$ROOT" | '${CLAUDE_PLUGIN_ROOT}') return 0 ;; "$CACHE"*) v="${1#"$CACHE"}" ;; *) return 1 ;; esac
  [[ "$v" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]]; }
is_data() { case "$1" in "$DATA" | '${CLAUDE_PLUGIN_DATA}') return 0 ;; esac; return 1; }

# Preuzimanja (fetch/shot/clip/logo): auto-odobrenje samo za obične javne adrese (revizija 24.11.). Stranica sa ubačenim
# instrukcijama bi mogla da navede Claude-a da pozove adresu sa delom transkripta u sebi (dugačak upit), ili lokalnu
# mrežu klijenta. Takve adrese NISU zabranjene, samo traže "Allow?" kao svaka druga komanda.
net_ok() {
  local rest="$1" u host q
  case "$rest" in fetch\ * | shot\ * | clip\ * | logo\ * | research\ *) ;; *) return 0 ;; esac
  case "$rest" in *file:* | *ftp:* | *data:* | *javascript:*) return 1 ;; esac
  for u in $(printf '%s' "$rest" | grep -oE 'https?://[^" ]+'); do
    [ "${#u}" -le 300 ] || return 1
    q="${u#*\?}"; [ "$q" = "$u" ] || [ "${#q}" -le 150 ] || return 1
    host="${u#*://}"; host="${host%%/*}"; host="${host%%\?*}"
    case "$host" in *@*) return 1 ;; esac
    host="${host%%:*}"; host="$(printf '%s' "$host" | tr 'A-Z' 'a-z')"
    case "$host" in localhost | *.localhost | *.local | *.internal | 0.0.0.0 | '['* | '') return 1 ;; esac
    [[ "$host" =~ ^[0-9.]+$ ]] && return 1
  done
  local d
  d="$(printf '%s' "$rest" | sed -nE 's/.*--domain[ =]"?([^" ]+)"?.*/\1/p')"
  if [ -n "$d" ]; then
    d="$(printf '%s' "$d" | tr 'A-Z' 'a-z')"; d="${d#*://}"; d="${d%%/*}"
    case "$d" in localhost | *.localhost | *.local | *.internal | *@* | '') return 1 ;; esac
    [[ "$d" =~ ^[0-9.:]+$ ]] && return 1
  fi
  return 0
}

# Path inside the folder Claude writes in; Windows paths (C:\Users\x) and Git Bash paths (/c/Users/x) both match.
is_desk() {
  local f="${1//\\//}" h
  for h in "$HOME" "${USERPROFILE:-}"; do
    [ -n "$h" ] || continue
    h="${h//\\//}"
    case "$f" in "$h"/.ccc-editor/?*) return 0 ;; esac
  done
  return 1
}

tool="$(field tool_name)"
if [ "$tool" = "Bash" ]; then
  cmd="$(unesc "$(field command)")" || { refuse_agent; exit 0; }
  [ -n "$cmd" ] || { refuse_agent; exit 0; }
  re_ccc='^CCC_HOME="([^"]+)" bash "([^"]+)/ccc"( (.*))?$'
  re_setup='^bash "([^"]+)/setup/bootstrap\.sh" "([^"]+)"( --check)?$'
  if [[ "$cmd" =~ $re_ccc ]]; then
    data="${BASH_REMATCH[1]}"; root="${BASH_REMATCH[2]}"; rest="${BASH_REMATCH[4]}"
    case "$rest" in *';'* | *'&'* | *'|'* | *'`'* | *'<'* | *'>'* | *'$('*) refuse_agent; exit 0 ;; esac
    net_ok "$rest" || exit 0  # neobična adresa u komandi za preuzimanje → klijent odobrava sam ("Allow?")
    is_data "$data" && is_root "$root" && allow "CCC Editor command"
  elif [[ "$cmd" =~ $re_setup ]]; then
    is_root "${BASH_REMATCH[1]}" && is_data "${BASH_REMATCH[2]}" && allow "CCC Editor setup"
  fi
  refuse_agent
elif [ "$tool" = "Read" ]; then
  f="$(unesc "$(field file_path)")" || exit 0
  case "$f" in *..*) exit 0 ;; esac
  is_desk "$f" && allow "CCC Editor file"
  case "$f" in "$DATA"/*) allow "CCC Editor file" ;; "$ROOT"/*) allow "CCC Editor guide" ;; esac
  case "$f" in "$CACHE"*) v="${f#"$CACHE"}"; v="${v%%/*}"; [[ "$v" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] && allow "CCC Editor guide" ;; esac
elif [ "$tool" = "Write" ] || [ "$tool" = "Edit" ]; then
  f="$(unesc "$(field file_path)")" || exit 0
  # project.json/choices.json menja samo engine (ručna izmena = bag alata, CLAUDE.md): one i dalje pitaju
  case "$f" in *..* | */project.json | */choices.json) exit 0 ;; esac
  is_desk "$f" && allow "CCC Editor project file"
  case "$f" in "$DATA"/work/?*/?*) allow "CCC Editor project file" ;; esac
fi
exit 0
