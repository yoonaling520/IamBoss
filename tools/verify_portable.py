"""Check release contents and run an offline smoke test on the host architecture."""
import hashlib
import json
import os
from pathlib import Path
import platform
import re
import subprocess
import tempfile
import urllib.request
import uuid
import zipfile
from portable import FILES, OUT, MANIFEST, TARGETS


def smoke(app, windows):
    with tempfile.TemporaryDirectory(prefix="IamBoss smoke ") as tmp:
        app.extractall(tmp)
        root = Path(tmp) / "IamBoss"
        home = Path(tmp) / "test-home"
        sessions = home / "sessions" / "2026" / "03" / "01"
        sessions.mkdir(parents=True)
        key = str(uuid.uuid4())
        timestamp = "2026-03-01T12:00:00.000Z"
        usage = dict(input_tokens=480, cached_input_tokens=200, output_tokens=20,
                     reasoning_output_tokens=10, total_tokens=500)
        lines = [
            ("session_meta", dict(id=key, timestamp=timestamp, originator="codex_cli_rs")),
            ("event_msg", dict(type="task_started", turn_id="synthetic-turn")),
            ("turn_context", dict(model="gpt-5")),
            ("event_msg", dict(type="user_message", message="private test message")),
            ("event_msg", dict(type="token_count", info=dict(total_token_usage=usage, last_token_usage=usage))),
            ("event_msg", dict(type="task_complete", turn_id="synthetic-turn", duration_ms=3000)),
        ]
        log = sessions / f"rollout-2026-03-01T12-00-00-{key}.jsonl"
        log.write_text("".join(json.dumps(dict(timestamp=timestamp, type=t, payload=p))+"\n"
                               for t, p in lines), encoding="utf-8")
        env = dict(os.environ, CODEX_HOME=str(home))
        if windows:
            env["PATH"] = str(Path(os.environ["SystemRoot"]) / "System32")
            command = [env["COMSPEC"], "/d", "/c", "Start-Windows.bat", "--setup", "--no-open"]
        else:
            env["PATH"] = "/usr/bin:/bin"
            for name in ["Start-Mac.command", "runtime/node", "runtime/ccusage"]:
                (root / name).chmod(0o755)
            command = ["./Start-Mac.command", "--setup", "--no-open"]
        with subprocess.Popen(command, cwd=root, env=env, stdout=subprocess.PIPE,
                              stdin=subprocess.DEVNULL, text=True, encoding="utf-8") as child:
            try:
                line = child.stdout.readline()
                url = re.search(r"http://127\.0\.0\.1:\d+", line)[0]
                setup = child.stdout.readline().strip()
                local = urllib.request.build_opener(urllib.request.ProxyHandler({}))
                with local.open(url, timeout=8) as page:
                    html = page.read().decode()
                token = re.search(r'name="ledger-token" content="([a-f0-9]+)"', html)[1]

                def post(name):
                    headers = {"Origin": url, "X-Ledger-Token": token, "Content-Type": "application/json"}
                    request = urllib.request.Request(url + "/api/" + name, b"{}", headers)
                    with local.open(request, timeout=30) as response:
                        return json.load(response)

                try:
                    assert setup.startswith("IAMBOSS_SETUP ")
                    assert json.loads(setup.split(" ", 1)[1])["scan"] == "imported"
                    assert "private test message" not in setup and key not in setup
                    first = json.loads((root / "data" / "local.json").read_bytes())
                    assert first["totals"]["totalTokens"] == 500
                    request = urllib.request.Request(url + "/api/worktime", headers={"X-Ledger-Token": token})
                    with local.open(request, timeout=10) as response:
                        history = json.load(response)
                    assert history["totalMs"] == 3000 and len(history["tasks"]) == 1
                    assert "private test message" not in json.dumps(history)
                    data = post("scan")
                    assert data["collector"] == dict(kind="bundled", version=MANIFEST["dependencies"]["ccusage"])
                    assert not data["settings"]["remote"]
                    assert len(data["snapshots"]) == 1
                    assert data["snapshots"][0]["totals"]["totalTokens"] == 500
                    assert "private test message" not in json.dumps(data)
                finally:
                    post("stop")
                assert child.wait(timeout=10) == 0
            finally:
                if child.poll() is None:
                    child.kill()


def check():
    arch = {"amd64": "x64", "x86_64": "x64", "arm64": "arm64"}.get(platform.machine().lower())
    host = {"Windows": "windows", "Darwin": "macos"}.get(platform.system())
    digests = (OUT / "SHA256SUMS.txt").read_text().splitlines()
    for target in TARGETS:
        win = target.startswith("windows")
        ext = ".exe" if win else ""
        file = OUT / f"IamBoss-{MANIFEST['version']}-{target}.zip"
        assert hashlib.sha256(file.read_bytes()).hexdigest()+"  "+file.name in digests
        with zipfile.ZipFile(file) as archive:
            run = ["Start-Windows.bat" if win else "Start-Mac.command", "runtime/node"+ext, "runtime/ccusage"+ext]
            expected = [*FILES, *run, "runtime/NODE-LICENSE.txt", "runtime/CCUSAGE-LICENSE.txt"]
            assert sorted(archive.namelist()) == sorted("IamBoss/"+p for p in expected)
            assert archive.testzip() is None
            for name in run:
                assert archive.getinfo("IamBoss/"+name).external_attr >> 16 & 0o111
            if not win:
                assert b"\r" not in archive.read("IamBoss/Start-Mac.command")
            print(target, "contents, integrity and permissions OK", flush=True)
            if target == f"{host}-{arch}":
                smoke(archive, win)
                print(target, "offline launch, usage collection and clean shutdown OK", flush=True)


if __name__ == "__main__":
    check()
