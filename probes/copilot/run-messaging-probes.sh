#!/usr/bin/env bash
# HITLD Copilot CLI messaging probes (v4, run after run-probes.sh v3). Local only, throwaway repo, no pushes.
# Question: can a parent session message and observe a child session, and can a child message its parent?
#   M1  in-session background agents: task tool, list_agents, write_agent (parent -> child), read_agent (child -> parent)
#   M2  COPILOT_AGENT_SESSION_ID in the agent's shell, and the hook payload's session_id: do they match the JSON stream id?
#   M3  ACP (`copilot --acp`): initialize, session/new, a follow-up prompt on the same session, session/list, and a second
#       controller loading the same session while the first is open
set -u
COPILOT="${COPILOT:-copilot}"
if command -v timeout >/dev/null 2>&1; then TO=(timeout 300); elif command -v gtimeout >/dev/null 2>&1; then TO=(gtimeout 300); else TO=(); fi
MODEL_ARGS=(); [ -n "${MODEL:-}" ] && MODEL_ARGS=(--model "$MODEL")
HERE="$(cd "$(dirname "$0")" && pwd)"
WORK="$(mktemp -d)"; RES="$WORK/results"; REPO="$WORK/repo"; mkdir -p "$RES" "$REPO/.github/hooks"
cd "$REPO" && git init -q && git config user.email probe@example.invalid && git config user.name probe
echo "probe repo" > README.md && git add -A && git commit -qm init
"$COPILOT" --version > "$RES/00-version.txt" 2>&1
cat > "$REPO/.github/hooks/log-hook.sh" <<'HOOK'
#!/usr/bin/env bash
cat >> "${PROBE_RES:?}/payloads.jsonl"; echo >> "$PROBE_RES/payloads.jsonl"; exit 0
HOOK
chmod +x "$REPO/.github/hooks/log-hook.sh"
cat > "$REPO/.github/hooks/log.json" <<JSON
{ "version": 1, "hooks": { "PreToolUse": [ { "type": "command", "matcher": "*", "bash": "$REPO/.github/hooks/log-hook.sh", "timeoutSec": 5, "env": { "PROBE_RES": "$RES" } } ] } }
JSON
git add -A && git commit -qm "log hook"

ALLOW=(--allow-tool='shell(sleep:*)' --allow-tool='shell(echo:*)' --allow-tool='shell(env)' --allow-tool='shell(printenv:*)')
run() { local name="$1" prompt="$2"; shift 2; echo ">>> $name"
  ( cd "$REPO" && ${TO[@]+"${TO[@]}"} "$COPILOT" -p "$prompt" --trust-folder --no-ask-user --no-color --output-format json \
      --usage-output-file "$RES/$name-usage.json" ${MODEL_ARGS[@]+"${MODEL_ARGS[@]}"} "$@" > "$RES/$name.jsonl" 2> "$RES/$name.stderr"; echo "exit=$?" > "$RES/$name.exit" ); cat "$RES/$name.exit"; }

# M1: background agent, then message it, then read it
run m1-agents "Do these steps in order and report each tool's result verbatim. 1) Use your task tool to start a BACKGROUND agent whose only job is: run 'sleep 25 && echo child-finished' and then wait for a message from its parent and reply with the text of that message. 2) Call list_agents. 3) Call write_agent to send that agent the message 'PING-FROM-PARENT'. 4) Call read_agent for that agent and print everything it returns. 5) Say whether the child could send you a message on its own before you read it." "${ALLOW[@]}"

# M2: identity values visible to a shell command and to the hook
run m2-identity "Run exactly this shell command and print its output: printenv COPILOT_AGENT_SESSION_ID" "${ALLOW[@]}"

# M3: ACP
if command -v python3 >/dev/null 2>&1; then
  mkdir -p "$WORK/acpwd"; ( cd "$WORK/acpwd" && git init -q )
  ${TO[@]+"${TO[@]}"} python3 "$HERE/acp_client.py" "$(command -v "$COPILOT")" "$WORK/acpwd" "$RES/m3-acp-frames.jsonl" > "$RES/m3-acp-summary.txt" 2>&1
  cat "$RES/m3-acp-summary.txt"
fi

python3 - "$RES" <<'PY' > "$RES/SUMMARY.md"
import json, os, sys, re
res = sys.argv[1]
print("# Messaging probe summary\n")
def tools(path):
    names = []
    for line in open(path, errors='replace'):
        for m in re.finditer(r'"(?:toolName|tool_name|name)"\s*:\s*"([^"]+)"', line): names.append(m.group(1))
    return names
f = os.path.join(res, "m1-agents.jsonl")
if os.path.exists(f):
    t = tools(f)
    print("- M1 tool names seen in the stream:", sorted({n for n in t if n in ("task","list_agents","write_agent","read_agent")}) or "none of task/list_agents/write_agent/read_agent")
p = os.path.join(res, "payloads.jsonl")
if os.path.exists(p):
    seen = {}
    for line in open(p, errors='replace'):
        try: d = json.loads(line)
        except Exception: continue
        seen.setdefault(d.get("tool_name"), d)
    for n, d in seen.items():
        if n in ("task","list_agents","write_agent","read_agent","Task","ListAgents","WriteAgent","ReadAgent"):
            print(f"- hook payload for {n}: {json.dumps(d.get('tool_input'))[:300]}")
    print("- tool names the hook saw:", sorted(k for k in seen if k))
m2 = os.path.join(res, "m2-identity.jsonl")
if os.path.exists(m2):
    ids = set(re.findall(r'"sessionId"\s*:\s*"([0-9a-f-]{36})"', open(m2, errors='replace').read()))
    body = open(m2, errors='replace').read()
    print("- M2 stream session ids:", sorted(ids), "| appears in shell output:", any(i in body.split('printenv')[-1] for i in ids))
for n in ("m1-agents","m2-identity"):
    u = os.path.join(res, n + "-usage.json")
    print(f"- {n} usage file:", "written" if os.path.exists(u) else "not written")
a = os.path.join(res, "m3-acp-summary.txt")
if os.path.exists(a): print("\n## M3 ACP\n" + open(a).read())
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
OUT="$HOME/copilot-messaging-probe-$(date +%Y%m%d-%H%M).tgz"; tar -czf "$OUT" -C "$WORK" results
echo; echo "Done. Skim $RES (redacted for tokens and emails), then send: $OUT"; echo "Cleanup: rm -rf $WORK"
