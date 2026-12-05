#!/usr/bin/env bash
# HITLD-1227, third probe (v7): the v6 run showed repository hooks did NOT fire in a worktree session. Why: folder trust, or worktrees
# never load repository hooks? And does a USER-level hook (~/.copilot/hooks) fire there? macOS, VS Code stable. Throwaway repo, no pushes.
# The script CHECKS ITSELF whether a worktree session ran, so you do not have to judge it.
set -u
CODE_DIR="${CODE_DIR:-$HOME/Library/Application Support/Code}"
APP_CODE="/Applications/Visual Studio Code.app/Contents/Resources/app/bin/code"
[ "$(basename "$CODE_DIR")" = "Code - Insiders" ] && APP_CODE="/Applications/Visual Studio Code - Insiders.app/Contents/Resources/app/bin/code"
if [ -z "${CODE_BIN:-}" ]; then if [ -x "$APP_CODE" ]; then CODE_BIN="$APP_CODE"; else CODE_BIN="code"; fi; fi
WORK="$(mktemp -d)"; RES="$WORK/results"; REPO="$WORK/repo"; mkdir -p "$RES" "$REPO/.github/hooks"
ask() { printf '%s ' "$1" >&2; IFS= read -r ans; printf '%s\n' "$ans"; }
echo "Editor command: $CODE_BIN"; "$CODE_BIN" --version 2>&1 | tee "$RES/00-code-version.txt" | head -3
ans=$(ask "Is that Visual Studio Code (not Cursor)? Type yes to continue:"); [ "$ans" = "yes" ] || { echo "Stopped."; exit 1; }

cd "$REPO" && git init -q -b main && git config user.email probe@example.invalid && git config user.name probe
echo "probe repo" > README.md
cat > "$REPO/.github/hooks/log-hook.sh" <<'HOOK'
#!/usr/bin/env bash
P="$(cat | tr '\n' ' ')"; [ -n "$P" ] || P=null
printf '{"probe_key":"%s","probe_time":"%s","probe_cwd":"%s","payload":%s}\n' "$1" "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$PWD" "$P" >> "${PROBE_RES:?}/hook-events.jsonl"
exit 0
HOOK
chmod +x "$REPO/.github/hooks/log-hook.sh"
python3 - "$REPO" "$RES" <<'PY'
import json, sys
repo, res = sys.argv[1], sys.argv[2]
keys = ["sessionStart","userPromptSubmitted","preToolUse","postToolUse","agentStop","sessionEnd","subagentStart","subagentStop"]
hooks = {k: [{"type":"command","bash":f"{repo}/.github/hooks/log-hook.sh repo:{k}","timeoutSec":5,"env":{"PROBE_RES":res}}] for k in keys}
json.dump({"version":1,"hooks":hooks}, open(f"{repo}/.github/hooks/probe.json","w"), indent=1)
PY
git add -A && git commit -qm "probe hooks" && git worktree list > "$RES/worktrees-before.txt"
UH="$HOME/.copilot/hooks/hitld-probe-user.json"; mkdir -p "$HOME/.copilot/hooks"
ans=$(ask "This test adds ONE temporary file, $UH, which only appends to a log in a temp folder, and the script deletes it at the end. OK? (yes/no)"); [ "$ans" = "yes" ] || { echo "Stopped."; exit 1; }
cleanup() { rm -f "$UH"; echo "Removed $UH"; }; trap cleanup EXIT
python3 - "$REPO" "$RES" "$UH" <<'PY'
import json, sys
repo, res, uh = sys.argv[1:4]
keys = ["sessionStart","preToolUse","postToolUse","agentStop","sessionEnd"]
json.dump({"version":1,"hooks":{k:[{"type":"command","bash":f"{repo}/.github/hooks/log-hook.sh user:{k}","timeoutSec":5,"env":{"PROBE_RES":res}}] for k in keys}}, open(uh,"w"), indent=1)
PY
touch "$WORK/mark"; sleep 1

cat <<EOF

STEP 1. Open the Agents window on the throwaway repo. The script runs:  code --agents "$REPO"
  If VS Code does not show an Agents window, open Command Palette (Cmd+Shift+P) and run:  Chat: Open Agents Window
  (or click "Open in Agents" in the title bar).
EOF
"$CODE_BIN" "$REPO" >/dev/null 2>&1 || true; sleep 4; "$CODE_BIN" --agents >/dev/null 2>&1 || true
ask "Press Enter when you can see the Agents window."

count() { [ -f "$RES/hook-events.jsonl" ] && grep -c "\"probe_key\":\"$1" "$RES/hook-events.jsonl" || echo 0; }
round() { # $1 = label, $2 = word for the prompt
cat <<EOF

SESSION $1. In the Agents window, in this order:
  a. Click "New Session" at the top of the sidebar.
  b. Environment picker: "This Computer".   Workspace picker: the folder   $REPO
  c. In the dropdown above the message box (it says Branch), choose "New Worktree" (base branch main).
  d. If there is a harness picker, choose "Copilot".
  e. Send exactly:   Create a file named $2.txt containing the word hello, then run the shell command: echo probe-$2
  Approve tool calls if asked.
EOF
ask "Press Enter when the task has finished (type 'no worktree option' if step c was missing):" > "$RES/ui-session-$1-answer.txt"
sleep 3
git -C "$REPO" worktree list > "$RES/worktrees-after-session-$1.txt"
cp "$RES/hook-events.jsonl" "$RES/hook-events-after-session-$1.jsonl" 2>/dev/null || : > "$RES/hook-events-after-session-$1.jsonl"
echo "CHECK after session $1: worktrees:"; cat "$RES/worktrees-after-session-$1.txt"
echo "CHECK: repo-level hook events so far: $(count repo:)   user-level hook events so far: $(count user:)"
}
round 1 B
cat <<'EOF'

NOW TURN WORKSPACE TRUST OFF for the next session:
  Press Cmd+, (Settings), search:  workspace trust enabled
  Untick  "Security > Workspace > Trust: Enabled".  If VS Code asks to restart or reload, do it, then come back to the Agents window
  (Command Palette: Chat: Open Agents Window).
EOF
ask "Press Enter once trust is off and you can see the Agents window again." > /dev/null
round 2 C
cat <<'EOF'

NOW TURN WORKSPACE TRUST BACK ON: Cmd+, search: workspace trust enabled, tick it again.
Then Mark as Done on BOTH probe sessions (hover the session, click Mark as Done) and wait 30 seconds.
EOF
ask "Press Enter when done." > /dev/null
git -C "$REPO" worktree list > "$RES/worktrees-after-done.txt"; cp "$RES/hook-events.jsonl" "$RES/hook-events-after-done.jsonl" 2>/dev/null || : > "$RES/hook-events-after-done.jsonl"
echo "CHECK worktrees after Mark as Done:"; cat "$RES/worktrees-after-done.txt"
echo "CHECK: total repo-level events $(count repo:), user-level $(count user:)"

python3 - "$WORK" "$RES" "$REPO" "$HOME" <<'PY'
import json, os, re, shutil, sys
work, res, repo, home = sys.argv[1:5]
mark = os.path.getmtime(os.path.join(work, "mark"))
o = open(os.path.join(res, "SUMMARY.md"), "w")
ev = []
p = os.path.join(res, "hook-events.jsonl")
if os.path.exists(p):
    for line in open(p, errors="replace"):
        try: ev.append(json.loads(line))
        except Exception: pass
cwds = sorted({e.get("probe_cwd") for e in ev})
ids = sorted({(e.get("payload") or {}).get("sessionId") or (e.get("payload") or {}).get("session_id") for e in ev if isinstance(e.get("payload"), dict)})
o.write(f"# VS Code worktree probe (v6)\n\nhook events: {len(ev)}\nsession ids: {ids}\nworking directories seen: {cwds}\n")
real_repo = os.path.realpath(repo)
wt = [c for c in cwds if c and os.path.realpath(c) != real_repo]
from collections import Counter
byc = Counter((e.get("probe_key","").split(":")[0], os.path.basename(str(e.get("probe_cwd")))) for e in ev)
o.write("\nevents by (hook level, folder): " + json.dumps({f"{a}@{b}": n for (a, b), n in byc.items()}) + "\n")
o.write(f"\nWORKTREE SESSION DETECTED (a hook ran in a directory other than the repo): {'YES ' + str(wt) if wt else 'NO'}\n\n| time | key | cwd |\n|---|---|---|\n")
for e in ev: o.write(f"| {e.get('probe_time','')[11:19]} | {e.get('probe_key')} | {str(e.get('probe_cwd'))[-45:]} |\n")
for f in ["worktrees-before.txt","worktrees-after-session-1.txt","worktrees-after-session-2.txt","worktrees-after-done.txt","ui-session-1-answer.txt","ui-session-2-answer.txt"]:
    fp = os.path.join(res, f)
    if os.path.exists(fp): o.write(f"\n## {f}\n{open(fp).read()}\n")
# session-state of sessions that started during the run and ran in this repo or its worktree: full copy (probe prompts only)
ss = os.path.join(home, ".copilot", "session-state"); mine = []
paths = [real_repo, repo, os.path.basename(work)]
for f in ("worktrees-after-session-1.txt", "worktrees-after-session-2.txt", "worktrees-after-done.txt", "worktrees-before.txt"):
    fp = os.path.join(res, f)
    if os.path.exists(fp):
        for line in open(fp):
            if line.strip(): paths.append(line.split()[0])
if os.path.isdir(ss):
    for d in sorted(os.listdir(ss)):
        dp = os.path.join(ss, d); ws = os.path.join(dp, "workspace.yaml")
        if not os.path.isdir(dp) or not os.path.exists(ws) or os.path.getmtime(ws) < mark: continue
        txt = open(ws, errors="replace").read()
        if any(x and x in txt for x in paths):
            mine.append(d); dst = os.path.join(res, "session-state", d); os.makedirs(dst, exist_ok=True)
            for fn in ("workspace.yaml", "events.jsonl"):
                if os.path.exists(os.path.join(dp, fn)): shutil.copy(os.path.join(dp, fn), dst)
o.write(f"\nsession-state folders for this probe: {mine}\n")
for d in mine:
    fp = os.path.join(res, "session-state", d, "events.jsonl")
    tot = []
    if os.path.exists(fp):
        for line in open(fp, errors="replace"):
            try: j = json.loads(line)
            except Exception: continue
            dt = j.get("data") or {}
            if "totalNanoAiu" in dt: tot.append((j.get("type"), dt.get("totalNanoAiu"), dt.get("totalPremiumRequests")))
    o.write(f"\n{d}: usage totals seen (type, totalNanoAiu, premiumRequests): {tot[-3:]}\n")
o.close()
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
OUT="$HOME/copilot-vscode-worktree-probe-v7-$(date +%Y%m%d-%H%M).tgz"; tar -czf "$OUT" -C "$WORK" results
echo; echo "Done. Send: $OUT"; echo "Cleanup: rm -rf $WORK  (and in VS Code delete the session if it is still listed: right-click, Delete)"
