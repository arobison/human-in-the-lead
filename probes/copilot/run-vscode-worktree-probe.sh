#!/usr/bin/env bash
# HITLD-1227, second probe (v6): ONE thing: do repository hooks fire in a VS Code Copilot session that runs in a git WORKTREE,
# and what happens when the session is marked Done. macOS, VS Code stable. Throwaway repo, no pushes.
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
hooks = {k: [{"type":"command","bash":f"{repo}/.github/hooks/log-hook.sh {k}","timeoutSec":5,"env":{"PROBE_RES":res}}] for k in keys}
json.dump({"version":1,"hooks":hooks}, open(f"{repo}/.github/hooks/probe.json","w"), indent=1)
PY
git add -A && git commit -qm "probe hooks" && git worktree list > "$RES/worktrees-before.txt"
touch "$WORK/mark"; sleep 1

cat <<EOF

STEP 1. Open the Agents window on the throwaway repo. The script runs:  code --agents "$REPO"
  If VS Code does not show an Agents window, open Command Palette (Cmd+Shift+P) and run:  Chat: Open Agents Window
  (or click "Open in Agents" in the title bar).
EOF
"$CODE_BIN" "$REPO" >/dev/null 2>&1 || true; sleep 4; "$CODE_BIN" --agents >/dev/null 2>&1 || true
ask "Press Enter when you can see the Agents window."

cat <<EOF

STEP 2. Start the worktree session. In the Agents window, in this order:
  a. Click "New Session" at the top of the sidebar.
  b. Environment picker: choose "This Computer".
  c. Workspace picker: choose the folder   $REPO   (if it is not listed: "Open Folder" and pick it). Trust the folder if asked.
  d. In the dropdown above the message box (it says Branch), change it to "New Worktree". If it asks for a base branch choose main.
  e. If there is a harness picker, choose "Copilot".
  f. Send exactly:   Create a file named b.txt containing the word hello, then run the shell command: echo probe-B
  Approve tool calls if asked. If you cannot find step d, STOP and type "no worktree option" at the next question.
EOF
ans=$(ask "Press Enter when the task has finished (or type 'no worktree option' if step d was missing):")
echo "$ans" > "$RES/ui-step2-answer.txt"
sleep 3
git -C "$REPO" worktree list > "$RES/worktrees-after-run.txt"
cp "$RES/hook-events.jsonl" "$RES/hook-events-after-run.jsonl" 2>/dev/null || : > "$RES/hook-events-after-run.jsonl"
N1=$(wc -l < "$RES/hook-events-after-run.jsonl" | tr -d ' ')
echo; echo "CHECK: git worktrees now:"; cat "$RES/worktrees-after-run.txt"
echo "CHECK: hook events logged so far: $N1"
cat <<'EOF'

STEP 3. Hover the context-window control in the chat input of THIS session and read what it shows.
EOF
ask "What does it show (tokens, credits)?" > "$RES/ui-hover.txt"

cat <<'EOF'

STEP 4. Mark the session Done: hover the session in the sidebar and click "Mark as Done". Wait about 30 seconds.
EOF
ask "Press Enter after you clicked Mark as Done and waited."
git -C "$REPO" worktree list > "$RES/worktrees-after-done.txt"
cp "$RES/hook-events.jsonl" "$RES/hook-events-after-done.jsonl" 2>/dev/null || : > "$RES/hook-events-after-done.jsonl"
N2=$(wc -l < "$RES/hook-events-after-done.jsonl" | tr -d ' ')
echo "CHECK: worktrees after Mark as Done:"; cat "$RES/worktrees-after-done.txt"; echo "CHECK: hook events now: $N2 (was $N1)"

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
o.write(f"\nWORKTREE SESSION DETECTED (a hook ran in a directory other than the repo): {'YES ' + str(wt) if wt else 'NO'}\n\n| time | key | cwd |\n|---|---|---|\n")
for e in ev: o.write(f"| {e.get('probe_time','')[11:19]} | {e.get('probe_key')} | {str(e.get('probe_cwd'))[-45:]} |\n")
for f in ["worktrees-before.txt","worktrees-after-run.txt","worktrees-after-done.txt","ui-step2-answer.txt","ui-hover.txt"]:
    fp = os.path.join(res, f)
    if os.path.exists(fp): o.write(f"\n## {f}\n{open(fp).read()}\n")
# session-state of sessions that started during the run and ran in this repo or its worktree: full copy (probe prompts only)
ss = os.path.join(home, ".copilot", "session-state"); mine = []
paths = [real_repo, repo, os.path.basename(work)]
for f in ("worktrees-after-run.txt", "worktrees-after-done.txt", "worktrees-before.txt"):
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
OUT="$HOME/copilot-vscode-worktree-probe-$(date +%Y%m%d-%H%M).tgz"; tar -czf "$OUT" -C "$WORK" results
echo; echo "Done. Send: $OUT"; echo "Cleanup: rm -rf $WORK  (and in VS Code delete the session if it is still listed: right-click, Delete)"
