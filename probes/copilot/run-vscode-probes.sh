#!/usr/bin/env bash
# HITLD Copilot probe for VS Code (v5): HITLD-1227, the close signal and the usage figure of a VS Code Copilot session.
# macOS. You drive VS Code by hand; this script prepares a throwaway repo, logs every hook, turns on the OpenTelemetry file,
# then collects what changed. It never pushes. It copies files only from the throwaway repo's own VS Code storage; for every
# other VS Code or ~/.copilot file it records NAMES and usage-like numbers only, never conversation text.
# Questions it settles (research of 2026-12-03 found these undocumented):
#   V1  Do repository hooks fire in a local agent session AND in a worktree session? Which cwd, which event names, which payload?
#   V2  Do stop/agentStop and sessionEnd fire in VS Code, when (turn end, session close, archive), and with what reason?
#   V3  Does the OpenTelemetry file carry tokens, and does anything on disk carry the AI-credit total the hover shows?
#   V4  What numbers does the UI show (context-window hover, per-response hover, Agent Debug Logs Summary)?
#   V5  What does `chat.agentHost.agentOrchestrationLimits` allow (the numbers)?
set -u
CODE_DIR="${CODE_DIR:-$HOME/Library/Application Support/Code}"      # for Insiders: CODE_DIR="$HOME/Library/Application Support/Code - Insiders"
# Use VS Code's own bundle: a bare `code` on PATH can be another editor's shim (Cursor installs one).
APP_CODE="/Applications/Visual Studio Code.app/Contents/Resources/app/bin/code"
[ "$(basename "$CODE_DIR")" = "Code - Insiders" ] && APP_CODE="/Applications/Visual Studio Code - Insiders.app/Contents/Resources/app/bin/code"
if [ -z "${CODE_BIN:-}" ]; then if [ -x "$APP_CODE" ]; then CODE_BIN="$APP_CODE"; else CODE_BIN="code"; fi; fi
WORK="$(mktemp -d)"; RES="$WORK/results"; REPO="$WORK/repo"; mkdir -p "$RES" "$REPO/.github/hooks" "$REPO/.vscode"
HERE="$(cd "$(dirname "$0")" && pwd)"
ask() { printf '%s ' "$1" >&2; IFS= read -r ans; printf '%s\n' "$ans"; }
note() { printf '\n== %s ==\n' "$1" | tee -a "$RES/notes.md" >/dev/null; printf '%s\n' "$2" >> "$RES/notes.md"; }

cd "$REPO" && git init -q && git config user.email probe@example.invalid && git config user.name probe
echo "probe repo" > README.md
echo "Editor command: $CODE_BIN"; "$CODE_BIN" --version 2>&1 | tee "$RES/00-code-version.txt" | head -3
ans=$(ask "Is that Visual Studio Code (not Cursor or another editor)? Type yes to continue:"); [ "$ans" = "yes" ] || { echo "Stopped. Set CODE_BIN to VS Code's own command and rerun."; exit 1; }
"$CODE_BIN" --version > "$RES/00-code-version.txt" 2>&1 || echo "no 'code' command on PATH: open the folder by hand" > "$RES/00-code-version.txt"
( copilot --version > "$RES/00-copilot-version.txt" 2>&1 ) || true

# One hook script logs every event with the key it was registered under, the env it sees, and its cwd.
cat > "$REPO/.github/hooks/log-hook.sh" <<'HOOK'
#!/usr/bin/env bash
# $1 = the event key this hook was registered under
P="$(cat | tr '\n' ' ')"; [ -n "$P" ] || P=null
printf '{"probe_key":"%s","probe_time":"%s","probe_cwd":"%s","probe_ppid_cmd":"%s","payload":%s,"env":"%s"}\n' "$1" "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$PWD" "$(ps -o comm= -p $PPID 2>/dev/null)" "$P" "$(env | grep -iE '^(COPILOT|VSCODE|CLAUDE|HITLD|PROBE)' | tr '\n' ' ' | sed 's/"/\\"/g')" >> "${PROBE_RES:?}/hook-events.jsonl"
exit 0
HOOK
chmod +x "$REPO/.github/hooks/log-hook.sh"
python3 - "$REPO" "$RES" <<'PY'
import json, sys
repo, res = sys.argv[1], sys.argv[2]
# Both spellings, because the VS Code "Copilot" harness uses camelCase names and the "Local" harness PascalCase ones.
keys = ["sessionStart","SessionStart","userPromptSubmitted","UserPromptSubmit","preToolUse","PreToolUse","postToolUse","PostToolUse",
        "subagentStart","SubagentStart","subagentStop","SubagentStop","agentStop","Stop","sessionEnd","SessionEnd","preCompact","PreCompact"]
hooks = {k: [{"type":"command","bash":f"{repo}/.github/hooks/log-hook.sh {k}","timeoutSec":5,"env":{"PROBE_RES":res}}] for k in keys}
json.dump({"version":1,"hooks":hooks}, open(f"{repo}/.github/hooks/probe.json","w"), indent=1)
json.dump({"github.copilot.chat.otel.enabled": True, "github.copilot.chat.otel.exporterType": "file",
           "github.copilot.chat.otel.outfile": f"{res}/otel.jsonl", "chat.useHooks": True},
          open(f"{repo}/.vscode/settings.json","w"), indent=1)
PY
git add -A && git commit -qm "probe hooks and settings"
touch "$WORK/mark"; sleep 1

cat <<EOF

STEP 1. Open the throwaway repo in VS Code and TRUST the folder when asked:
    $REPO
  (the script tries to open it now)
EOF
"$CODE_BIN" -n "$REPO" >/dev/null 2>&1 || true
ask "Press Enter when VS Code shows the repo and the folder is trusted."

cat <<'EOF'

STEP 2. A LOCAL agent session. Open Copilot Chat, choose Agent mode (note which harness the session picker says: Copilot or Local),
  and send exactly:   Create a file named a.txt containing the word hello, then run the shell command: echo probe-A
  Approve the tool calls if asked. Do not close the session yet.
  While it runs or just after, hover the CONTEXT WINDOW control in the chat input and write down what it shows
  (context tokens, the breakdown, and the session's total AI credits). Hover one response too (that turn's credits).
EOF
ask "Press Enter when the task is finished (the session is still open)."
ask "Context-window hover: type what it shows (tokens, credits) on one line:" > "$RES/ui-context-hover.txt"
ask "Per-response hover: type what it shows on one line:" > "$RES/ui-response-hover.txt"
cp "$RES/hook-events.jsonl" "$RES/hook-events-after-step2.jsonl" 2>/dev/null || echo "(no hook events yet)" > "$RES/hook-events-after-step2.jsonl"
date -u +%T > "$RES/time-step2-done.txt"

cat <<'EOF'

STEP 3. A WORKTREE session. In the Sessions view start a NEW session whose isolation is a Worktree (not the open folder), and send:
  Create a file named b.txt containing the word hello, then run the shell command: echo probe-B
  If a hook shows a "Won't run" badge, write that down.
EOF
ask "Press Enter when the worktree session's task is finished."
ask "Did any badge such as 'Won't run' appear on hooks? (type yes/no and the text):" > "$RES/ui-hook-badge.txt"
cp "$RES/hook-events.jsonl" "$RES/hook-events-after-step3.jsonl" 2>/dev/null || echo "(no hook events)" > "$RES/hook-events-after-step3.jsonl"
date -u +%T > "$RES/time-step3-done.txt"

cat <<'EOF'

STEP 4. The end of a session. First wait 60 seconds doing nothing, then in the Sessions view ARCHIVE (or mark Done) the worktree session,
  then CLOSE the local session's chat tab. Note the order and roughly when you did each.
EOF
ask "Press Enter after both are closed/archived."
date -u +%T > "$RES/time-step4-done.txt"

cat <<'EOF'

STEP 5. Debug logs. Open Command Palette -> "Developer: Show Chat Debug View" (or the Agent Debug Logs view). For the LOCAL session open
  its Summary view and write down: tokens, tool calls, duration. (If you cannot find it, type "not found".)
EOF
ask "Agent Debug Logs summary (one line):" > "$RES/ui-debug-summary.txt"
ask "Settings editor: the value shown for chat.agentHost.agentOrchestrationLimits (and any numbers on its description):" > "$RES/ui-orchestration-limits.txt"
ask "Where did you see any usage or credit figure for the WORKTREE session (hover, detail pane, nowhere)?" > "$RES/ui-worktree-usage.txt"

echo; echo "Collecting (metadata only outside the probe repo)..."
python3 - "$WORK" "$RES" "$CODE_DIR" "$REPO" "$HOME" <<'PY'
import json, os, re, sys, time
work, res, code_dir, repo, home = sys.argv[1:6]
mark = os.path.getmtime(os.path.join(work, "mark"))
KEY = re.compile(r'usage|credit|token|premium|nano|aiu|cost|model|duration|status|state|end|reason', re.I)
out = open(os.path.join(res, "disk-changes.txt"), "w")
def newer(root):
    for d, _, fs in os.walk(root):
        for f in fs:
            p = os.path.join(d, f)
            try:
                if os.path.getmtime(p) > mark: yield p
            except OSError: pass
def usage_keys(p, limit=60):
    n = 0
    try: text = open(p, errors="replace").read()
    except OSError: return
    objs = []
    try: objs = [json.loads(text)]
    except Exception:
        for line in text.splitlines():
            try: objs.append(json.loads(line))
            except Exception: pass
    def walk(o, path):
        nonlocal n
        if n >= limit: return
        if isinstance(o, dict):
            for k, v in o.items():
                if isinstance(v, (dict, list)): walk(v, path + "." + str(k))
                elif KEY.search(str(k)) and (isinstance(v, (int, float, bool)) or (isinstance(v, str) and len(v) < 60)):
                    out.write(f"      {path}.{k} = {v}\n"); n += 1
        elif isinstance(o, list):
            for i, v in enumerate(o[:50]): walk(v, f"{path}[{i}]")
    for o in objs[:300]: walk(o, "$")
roots = [(os.path.join(code_dir, "User", "workspaceStorage"), "workspaceStorage"), (os.path.join(code_dir, "User", "globalStorage"), "globalStorage"),
         (os.path.join(code_dir, "logs"), "logs"), (os.path.join(home, ".copilot"), "~/.copilot")]
# the probe repo's own workspaceStorage folder (its workspace.json names the repo): full copy allowed
mine = set()
ws = roots[0][0]
if os.path.isdir(ws):
    for d in os.listdir(ws):
        try:
            if repo in open(os.path.join(ws, d, "workspace.json")).read(): mine.add(os.path.join(ws, d))
        except OSError: pass
out.write(f"probe repo workspaceStorage folders: {sorted(mine)}\n")
import shutil
for root, label in roots:
    out.write(f"\n## {label}: files changed since the run started (names, sizes; usage-like keys only)\n")
    if not os.path.isdir(root): out.write("  (folder not found)\n"); continue
    for p in sorted(newer(root)):
        sz = os.path.getsize(p); rel = os.path.relpath(p, root)
        out.write(f"  {rel}  [{sz} bytes]\n")
        if p.endswith((".json", ".jsonl")) and sz < 5_000_000 and "Cache" not in p: usage_keys(p)
        if any(p.startswith(m + os.sep) for m in mine) and sz < 3_000_000:
            dst = os.path.join(res, "own-workspace-storage", os.path.relpath(p, ws)); os.makedirs(os.path.dirname(dst), exist_ok=True); shutil.copy(p, dst)
# VS Code log lines about hooks, usage, credits, telemetry (lines only, newest session's logs)
out.write("\n## log lines mentioning hook, credit, usage, otel, sessionEnd (first 150)\n")
cnt = 0
for p in sorted(newer(os.path.join(code_dir, "logs"))):
    try:
        for line in open(p, errors="replace"):
            if re.search(r'hook|credit|usage|otel|sessionEnd|agentStop|worktree', line, re.I) and cnt < 150:
                out.write(f"  {os.path.basename(p)}: {line.strip()[:240]}\n"); cnt += 1
    except OSError: pass
out.close()
PY

# What the OTel file carries
python3 - "$RES" <<'PY'
import json, os, re, sys
res = sys.argv[1]; p = os.path.join(res, "otel.jsonl"); o = open(os.path.join(res, "otel-summary.txt"), "w")
if not os.path.exists(p): o.write("NO otel.jsonl: the OpenTelemetry file exporter wrote nothing (setting not honoured, or needs VS Code restart).\n"); sys.exit()
names, attrs = {}, set()
for line in open(p, errors="replace"):
    try: j = json.loads(line)
    except Exception: continue
    s = json.dumps(j)
    for m in re.findall(r'"name": ?"([^"]+)"', s): names[m] = names.get(m, 0) + 1
    for m in re.findall(r'"(gen_ai\.[A-Za-z0-9_.]+|github\.[A-Za-z0-9_.]+|copilot\.[A-Za-z0-9_.]+)"', s): attrs.add(m)
o.write("span or metric names (count):\n"); [o.write(f"  {k} {v}\n") for k, v in sorted(names.items())]
o.write("\nattribute names:\n"); [o.write(f"  {a}\n") for a in sorted(attrs)]
credit = [a for a in attrs if re.search(r'credit|premium|nano|aiu|cost', a, re.I)]
o.write(f"\nCREDIT-LIKE ATTRIBUTES: {credit or 'none'}\n")
PY

python3 - "$RES" <<'PY'
import json, os, sys
res = sys.argv[1]; o = open(os.path.join(res, "SUMMARY.md"), "w"); p = os.path.join(res, "hook-events.jsonl")
o.write("# VS Code probe summary (v5)\n\n")
ev = []
if os.path.exists(p):
    for line in open(p, errors="replace"):
        try: ev.append(json.loads(line))
        except Exception: pass
o.write(f"hook events logged: {len(ev)}\n\n| time | key | cwd | payload keys |\n|---|---|---|---|\n")
for e in ev:
    pl = e.get("payload") or {}
    o.write(f"| {e.get('probe_time','')[11:23]} | {e.get('probe_key')} | {e.get('probe_cwd','')[-40:]} | {','.join(sorted(pl)) if isinstance(pl, dict) else ''} |\n")
keys = sorted({e.get("probe_key") for e in ev})
o.write(f"\nkeys that fired: {keys}\n")
for f in ["time-step2-done.txt","time-step3-done.txt","time-step4-done.txt","ui-context-hover.txt","ui-response-hover.txt","ui-hook-badge.txt","ui-debug-summary.txt","ui-orchestration-limits.txt","ui-worktree-usage.txt","otel-summary.txt"]:
    if os.path.exists(os.path.join(res, f)): o.write(f"\n## {f}\n{open(os.path.join(res, f)).read()}\n")
PY
cat "$RES/SUMMARY.md"

python3 - "$RES" "$HOME" <<'PY2'
import os, re, sys
res, home = sys.argv[1], sys.argv[2]
pats = [(r'gh[pousr]_[A-Za-z0-9]{20,}', '<redacted-token>'), (r'github_pat_[A-Za-z0-9_]{20,}', '<redacted-token>'),
        (r'[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}', '<redacted-email>')]
for root, _, files in os.walk(res):
    for f in files:
        p = os.path.join(root, f)
        try: t = open(p, errors='replace').read()
        except Exception: continue
        for a, b in pats: t = re.sub(a, b, t)
        open(p, 'w').write(t.replace(home, '~'))
PY2
OUT="$HOME/copilot-vscode-probe-$(date +%Y%m%d-%H%M).tgz"; tar -czf "$OUT" -C "$WORK" results
echo; echo "Done. Skim $RES/SUMMARY.md and disk-changes.txt (redacted for tokens, emails and your home path), then send: $OUT"
echo "Cleanup: rm -rf $WORK   (the worktree session may have left a git worktree beside the repo)"
