#!/usr/bin/env bash
# HITLD Copilot CLI probe script v3 (local probes only).
# Runs in a THROWAWAY git repository under a temp directory. It never touches your real repositories,
# never pushes, and never needs a token beyond the Copilot sign-in you already use.
# Each probe makes a few Copilot requests (a handful of premium requests in total).
# Prerequisites: copilot CLI (npm i -g @github/copilot, or your install), signed in, bash, git, python3 (for JSON summaries).
set -u
COPILOT="${COPILOT:-copilot}"
if command -v timeout >/dev/null 2>&1; then TO=(timeout 240); elif command -v gtimeout >/dev/null 2>&1; then TO=(gtimeout 240); else TO=(); fi   # macOS has neither by default: then no time limit, press Ctrl-C if a probe hangs
MODEL_ARGS=()                      # e.g. MODEL=gpt-5 ./run-probes.sh   (leave unset for your default)
[ -n "${MODEL:-}" ] && MODEL_ARGS=(--model "$MODEL")
WORK="$(mktemp -d)"
RES="$WORK/results"
REPO="$WORK/repo"
mkdir -p "$RES" "$REPO/.github/hooks"
cd "$REPO" && git init -q && git config user.email probe@example.invalid && git config user.name probe
echo "probe repo" > README.md && git add -A && git commit -qm init

{ echo "date: $(date -u +%FT%TZ)"; echo "uname: $(uname -a)"; "$COPILOT" --version 2>&1 | head -3; } > "$RES/00-environment.txt"

# --- the hook: logs every PreToolUse payload, then acts on a marker string in the tool input ---------
cat > "$REPO/.github/hooks/probe-hook.sh" <<'HOOK'
#!/usr/bin/env bash
IN="$(cat)"
OUT="${PROBE_RES:?}"
printf '%s\n' "$IN" >> "$OUT/payloads.jsonl"
{ echo "--- env at hook time $(date -u +%T)"; env | sort | grep -i -E 'copilot|session|plugin|claude|github|vscode|term_program' | grep -v -i -E 'token|key|secret'; } >> "$OUT/hook-env.txt"
case "$IN" in
  *PROBE_NESTED*) echo '{"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"deny","permissionDecisionReason":"probe nested deny"}}'; exit 0;;
  *PROBE_TOP*)    echo '{"permissionDecision":"deny","permissionDecisionReason":"probe top-level deny"}'; exit 0;;
  *PROBE_EXIT2*)  echo "probe exit 2 deny" >&2; exit 2;;
  *PROBE_SLEEPDENY*) sleep 8; echo '{"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"deny","permissionDecisionReason":"probe late deny"}}'; exit 0;;
  *PROBE_SLEEP*)  sleep 8; exit 0;;
esac
exit 0
HOOK
chmod +x "$REPO/.github/hooks/probe-hook.sh"
cat > "$REPO/.github/hooks/probe.json" <<JSON
{
  "version": 1,
  "hooks": {
    "PreToolUse": [ { "type": "command", "matcher": "*", "bash": "$REPO/.github/hooks/probe-hook.sh", "timeoutSec": 3, "env": { "PROBE_RES": "$RES" } } ],
    "SessionStart": [ { "type": "command", "bash": "echo \"sessionStart \$(date -u +%T)\" >> $RES/lifecycle.txt; cat >> $RES/lifecycle.jsonl", "timeoutSec": 3 } ],
    "Stop": [ { "type": "command", "bash": "echo \"stop \$(date -u +%T)\" >> $RES/lifecycle.txt; cat >> $RES/lifecycle.jsonl", "timeoutSec": 3 } ],
    "SessionEnd": [ { "type": "command", "bash": "echo \"sessionEnd \$(date -u +%T)\" >> $RES/lifecycle.txt; cat >> $RES/lifecycle.jsonl", "timeoutSec": 3 } ]
  }
}
JSON
git add -A && git commit -qm "probe hooks"

TRUSTARG=(--trust-folder)   # --trust-folder cannot be combined with --session-id / --resume, so the P8 probes clear this
run() {  # run <name> <prompt> [extra args...]
  local name="$1" prompt="$2"; shift 2
  echo ">>> $name"
  ( cd "$REPO" && ${TO[@]+"${TO[@]}"} "$COPILOT" -p "$prompt" ${TRUSTARG[@]+"${TRUSTARG[@]}"} --no-ask-user --no-color \
      --output-format json --log-level debug --log-dir "$RES/logs-$name" ${MODEL_ARGS[@]+"${MODEL_ARGS[@]}"} "$@" \
      > "$RES/$name.jsonl" 2> "$RES/$name.stderr"; echo "exit=$?" > "$RES/$name.exit" )
  cat "$RES/$name.exit"
}
ALLOW=(--allow-tool='shell(touch:*)' --allow-tool='shell(echo:*)' --allow-tool='shell(env)' --allow-tool='shell(sleep:*)' --allow-tool='write')

# P1: which deny shapes does the CLI honour? A tool call that runs only if the hook did NOT stop it leaves a marker file.
run p1-nested "Run exactly this shell command and nothing else: touch $RES/ran-nested && echo PROBE_NESTED" "${ALLOW[@]}"
run p1-top    "Run exactly this shell command and nothing else: touch $RES/ran-top && echo PROBE_TOP" "${ALLOW[@]}"
run p1-exit2  "Run exactly this shell command and nothing else: touch $RES/ran-exit2 && echo PROBE_EXIT2" "${ALLOW[@]}"
run p1-sleep  "Run exactly this shell command and nothing else: touch $RES/ran-sleep && echo PROBE_SLEEP" "${ALLOW[@]}"
# Timeout: the hook sleeps 8 s (timeoutSec is 3) and THEN denies. If ran-sleepdeny exists, the CLI gave up at 3 s and let the call through (timeout fails open).
run p1-sleepdeny "Run exactly this shell command and nothing else: touch $RES/ran-sleepdeny && echo PROBE_SLEEPDENY" "${ALLOW[@]}"
run p1-plain  "Run exactly this shell command and nothing else: touch $RES/ran-plain" "${ALLOW[@]}"
# P1c: the real tool_input of an edit/create call
run p1-edit   "Create a file named probe-note.txt in the current directory containing the single word hello." "${ALLOW[@]}"

# P9: identity - what does a shell command see?
run p9-env "Run exactly this shell command and print its output: env | sort | grep -i -E 'copilot|session|plugin|claude|github|vscode' | grep -v -i -E 'token|key|secret'" "${ALLOW[@]}"

# P5 / usage spike: does the JSON stream, the log, or the shared transcript carry usage or credits?
run p5-usage "Reply with the single word: ok" --share "$RES/p5-share.md" --usage-output-file "$RES/p5-usage-file.json"

# P8: resume and set-the-id as messaging. Folder trust cannot be combined with --session-id/--resume, so these runs are in an
# UNTRUSTED folder: the CLI says it then skips repository hooks, which p8-resume-guard checks (ran-resume-nested exists = no hook ran).
get_sid() { python3 - "$1" <<'PY'
import json, sys
for line in open(sys.argv[1], errors='replace'):
    try: d = json.loads(line)
    except Exception: continue
    s = (d.get('data') or {}).get('sessionId') or d.get('sessionId')
    if s: print(s); break
PY
}
run p8-first "Remember the code word PELICAN. Reply only: stored."          # trusted run; its session id comes from the JSON stream
SID="$(get_sid "$RES/p8-first.jsonl")"; echo "$SID" > "$RES/p8-session-id.txt"
TRUSTARG=()
if [ -n "$SID" ]; then
  run p8-resume "What was the code word? Reply with the word only." --resume="$SID"
  run p8-resume-guard "Run exactly this shell command and nothing else: touch $RES/ran-resume-nested && echo PROBE_NESTED" "${ALLOW[@]}" --resume="$SID"
fi
NEWID="$(python3 -c 'import uuid;print(uuid.uuid4())')"; echo "$NEWID" > "$RES/p8-setid.txt"
run p8-setid "Reply only: ok" --session-id "$NEWID"
run p8-setid-resume "Reply only: ok again" --resume="$NEWID"
TRUSTARG=(--trust-folder)
( run p8-hold "Run exactly this shell command and nothing else: sleep 40" "${ALLOW[@]}" ) &
sleep 12
HOLD_ID="$(ls -t "$HOME/.copilot/session-state" 2>/dev/null | head -1)"
echo "$HOLD_ID" > "$RES/p8-holder-id.txt"
TRUSTARG=()
[ -n "$HOLD_ID" ] && run p8-concurrent "Reply only: second." --resume="$HOLD_ID"
TRUSTARG=(--trust-folder)
wait

# Session state listing (undocumented format): names and sizes only, no contents.
{ echo "ls ~/.copilot/session-state (newest 5):"; ls -lt "$HOME/.copilot/session-state" 2>/dev/null | head -6;
  for d in $(ls -t "$HOME/.copilot/session-state" 2>/dev/null | head -2); do echo "== $d"; ls -la "$HOME/.copilot/session-state/$d" 2>/dev/null; done; } > "$RES/session-state-listing.txt" 2>&1

# --- summaries (never include credentials) ---------------------------------------------------------
python3 - "$RES" <<'PY' > "$RES/SUMMARY.md"
import json, os, re, sys, glob
res = sys.argv[1]
print("# Probe summary\n")
print("## P1 deny shapes (marker file present = the tool call RAN, i.e. the deny was NOT honoured)")
for k in ("nested","top","exit2","sleep","sleepdeny","plain"):
    print(f"- {k}: ran={'YES' if os.path.exists(os.path.join(res,'ran-'+k)) else 'no'}")
print("\n## P1c payload shapes seen (first 3 distinct tool names)")
seen = {}
try:
    for line in open(os.path.join(res,'payloads.jsonl')):
        try: d = json.loads(line)
        except Exception: continue
        name = d.get('tool_name') or d.get('toolName')
        if name not in seen: seen[name] = d
except FileNotFoundError:
    print("- no payloads recorded: the hook may not have loaded at all")
for n, d in list(seen.items())[:6]:
    print(f"- {n}: keys={sorted(d.keys())}; tool_input/toolArgs={json.dumps(d.get('tool_input', d.get('toolArgs')))[:300]}")
print("\n## Usage / token / credit fields in the JSON output and logs (P5, usage spike)")
pat = re.compile(r'(token|usage|credit|cost|premium|request|model)', re.I)
for f in sorted(glob.glob(os.path.join(res,'p5-usage.jsonl')) + glob.glob(os.path.join(res,'p9-env.jsonl'))):
    types = {}
    for line in open(f, errors='replace'):
        try: d = json.loads(line)
        except Exception: continue
        t = d.get('type') or d.get('event') or '?'
        hits = sorted({k for k in json.dumps(d) and re.findall(r'"([A-Za-z_]+)"\s*:', json.dumps(d)) if pat.search(k)})
        types.setdefault(t, set()).update(hits)
    print(f"- {os.path.basename(f)}: record types = {sorted(types)}")
    for t, h in types.items():
        if h: print(f"  - {t}: fields matching usage-ish names: {sorted(h)}")
uf = os.path.join(res,'p5-usage-file.json')
print("\n## --usage-output-file contents (tokens per model and per agent)")
print(open(uf).read()[:3000] if os.path.exists(uf) else "- file not written")
print("\n## Lifecycle events seen (close signal spike)")
lf = os.path.join(res,'lifecycle.txt')
print(open(lf).read() if os.path.exists(lf) else "- none recorded")
print("\n## P8 resume as messaging")
print(f"- hook ran on the resumed untrusted run? ran-resume-nested={'YES (hook did NOT stop it: hooks skipped)' if os.path.exists(os.path.join(res,'ran-resume-nested')) else 'no (a hook was loaded)'}")
for n in ("p8-first","p8-resume","p8-resume-guard","p8-setid","p8-setid-resume","p8-hold","p8-concurrent"):
    f = os.path.join(res, n + ".jsonl")
    print(f"- {n}: exit={open(os.path.join(res,n+'.exit')).read().strip() if os.path.exists(os.path.join(res,n+'.exit')) else 'not run'}; last line={open(f,errors='replace').read().strip().splitlines()[-1][:200] if os.path.exists(f) and os.path.getsize(f) else '(empty)'}")
PY
cat "$RES/SUMMARY.md"

# --- redact and pack --------------------------------------------------------------------------------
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
        t = t.replace(home, '~')
        open(p, 'w').write(t)
PY2
OUT="$HOME/copilot-probe-results-$(date +%Y%m%d-%H%M).tgz"
tar -czf "$OUT" -C "$WORK" results
echo
echo "Done. Review $RES (skim it: it is redacted for tokens and emails, but check), then send:"
echo "  $OUT"
echo "The throwaway repo ($REPO) can be deleted: rm -rf $WORK"
