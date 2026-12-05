#!/usr/bin/env python3
"""Minimal ACP (Agent Client Protocol) client for the HITLD messaging probe. Stdlib only.
Usage: acp_client.py <copilot> <workdir> <outfile.jsonl>
Drives `copilot --acp` over stdio: initialize, session/new, prompt 1, prompt 2 on the SAME session (a follow-up
message from the parent), session/list, then a SECOND acp process that session/load's the first session while the
first is still open (does a second controller get in?). Every frame in and out is written to outfile.
The prompts are text only: no tools are needed, so any permission request from the agent is CANCELLED, not allowed."""
import json, queue, subprocess, sys, threading, time

cop, wd, out = sys.argv[1], sys.argv[2], sys.argv[3]
log = open(out, "w")


def note(kind, obj):
    log.write(json.dumps({"t": round(time.time(), 3), "dir": kind, "msg": obj}) + "\n")
    log.flush()


class Acp:
    def __init__(self, name):
        self.name, self.n = name, 0
        self.p = subprocess.Popen([cop, "--acp"], stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                                  stderr=subprocess.DEVNULL, text=True, cwd=wd)
        self.q = queue.Queue()
        threading.Thread(target=self._read, daemon=True).start()

    def _read(self):
        for line in self.p.stdout:
            try:
                m = json.loads(line)
            except Exception:
                m = {"raw": line[:300]}
            note(self.name + "<-", m)
            self.q.put(m)

    def _write(self, m):
        note(self.name + "->", m)
        self.p.stdin.write(json.dumps(m) + "\n")
        self.p.stdin.flush()

    def call(self, method, params, timeout=180):
        self.n += 1
        i = self.n
        self._write({"jsonrpc": "2.0", "id": i, "method": method, "params": params})
        end, updates = time.time() + timeout, []
        while time.time() < end:
            try:
                m = self.q.get(timeout=1)
            except queue.Empty:
                continue
            if m.get("id") == i and "method" not in m:
                return m, updates
            if "method" in m and "id" in m:  # a request from the agent (for example a permission request): cancel it
                self._write({"jsonrpc": "2.0", "id": m["id"], "result": {"outcome": {"outcome": "cancelled"}}})
                updates.append({"agent_request": m["method"]})
            else:
                updates.append(m)
        return {"error": "timeout"}, updates

    def close(self):
        try:
            self.p.kill()
        except Exception:
            pass


def text_of(updates):
    s = ""
    for u in updates:
        c = ((u.get("params") or {}).get("update") or {}).get("content")
        if isinstance(c, dict) and c.get("text"):
            s += c["text"]
    return s


a = Acp("A")
r, _ = a.call("initialize", {"protocolVersion": 1, "clientCapabilities": {}})
print("initialize:", "ok" if "result" in r else r)
r, _ = a.call("session/new", {"cwd": wd, "mcpServers": []})
sid = (r.get("result") or {}).get("sessionId")
print("session/new:", sid or r)
if sid:
    r, up = a.call("session/prompt", {"sessionId": sid, "prompt": [{"type": "text", "text": "Remember the code word PELICAN. Reply only: stored."}]})
    print("prompt 1:", r.get("result") or r, "| streamed update frames:", len(up), "| text:", text_of(up)[:80])
    r, up = a.call("session/prompt", {"sessionId": sid, "prompt": [{"type": "text", "text": "What was the code word? Reply with the word only."}]})
    print("prompt 2 (follow-up on the same session):", r.get("result") or r, "| text:", text_of(up)[:80])
    r, _ = a.call("session/list", {})
    print("session/list:", json.dumps(r)[:300])
    b = Acp("B")
    b.call("initialize", {"protocolVersion": 1, "clientCapabilities": {}})
    r, up = b.call("session/load", {"sessionId": sid, "cwd": wd, "mcpServers": []}, timeout=60)
    print("second controller session/load while A is open:", json.dumps(r)[:300], "| replayed frames:", len(up))
    r, up = b.call("session/prompt", {"sessionId": sid, "prompt": [{"type": "text", "text": "Reply only: from-B"}]}, timeout=120)
    print("second controller prompt:", json.dumps(r)[:200], "| text:", text_of(up)[:80])
    b.close()
a.close()
