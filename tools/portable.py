"""Build portable IamBoss ZIPs using only Python 3.10+ and pinned upstream binaries."""
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import argparse
import base64
import hashlib
import json
import tarfile
import urllib.request
import zipfile

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "dist"
CACHE = OUT / ".downloads"
NODE = "24.24.0"
# https://nodejs.org/dist/v24.24.0/SHASUMS256.txt
TARGETS = {
    "windows-x64": "97cde0e6f2bfc44422cdb37ea507ca06f257b8bd70852ee532d44684e46561fc",
    "windows-arm64": "e182bd1026a6811c5ef22d8380dcc0bbb78006f752ee911f830f9b418e0da22f",
    "macos-arm64": "a729e07b7a04780eaf657544ab0a6d6c25a64a06f835cbc4caf50d9fe4126e14",
    "macos-x64": "584e8ea7a28ae61bd74d550c23883026b6febf7c0def35588a0ff62128875272",
}
MANIFEST = json.loads((ROOT / "package.json").read_bytes())
LOCK = json.loads((ROOT / "package-lock.json").read_bytes())["packages"]
# Never walk the checkout. In particular, data/, credentials, fixtures, caches,
# local screenshots, npm install state and .git/ must never enter a release.
FILES = [
    "package.json", "QUICKSTART.txt", "THIRD_PARTY.md", "AGENTS.md", "src/sidebar.ps1",
    "public/index.html", "public/style.css", "public/app.js", "public/chart.js",
    "public/i18n.js", "public/assets/brand/house.png", "public/studio/presence.css",
    *[f"src/{x}.mjs" for x in "collector context desktop model presence pricing server sync worktime".split()],
    *[f"public/studio/{x}.js" for x in "events presence renderer room scene sprites state-machine worktime".split()],
    *[f"public/assets/studio/{x}.png" for x in "cat city furniture motion poses staff walk".split()],
]


def download(url, method, expected):
    file = CACHE / url.rsplit("/", 1)[-1]
    if not file.is_file():
        print("Downloading", file.name, flush=True)
        with urllib.request.urlopen(url, timeout=90) as response:
            content = response.read()
        if hashlib.new(method, content).digest() != expected:
            raise ValueError(f"Unexpected checksum for {url}")
        file.write_bytes(content)
    elif hashlib.new(method, file.read_bytes()).digest() != expected:
        raise ValueError(f"Invalid cached download: {file}")
    return file


def read_member(archive, name):
    if isinstance(archive, zipfile.ZipFile):
        return archive.read(name)
    member = archive.getmember(name)
    if not member.isfile():
        raise ValueError(name)
    with archive.extractfile(member) as stream:
        return stream.read()


def build(target, fetch_only):
    system, arch = target.split("-")
    win = system == "windows"
    ext = ".exe" if win else ""
    platform = "win32" if win else "darwin"
    binary = LOCK[f"node_modules/@ccusage/ccusage-{platform}-{arch}"]
    if binary["version"] != MANIFEST["dependencies"]["ccusage"] or not binary["resolved"].startswith("https://registry.npmjs.org/@ccusage/"):
        raise ValueError("Unrecognized ccusage dependency")
    method, expected = binary["integrity"].split("-", 1)
    cc = download(binary["resolved"], method, base64.b64decode(expected))
    tag = f"node-v{NODE}-{'win' if win else 'darwin'}-{arch}"
    url = f"https://nodejs.org/dist/v{NODE}/{tag}" + (".zip" if win else ".tar.gz")
    node = download(url, "sha256", bytes.fromhex(TARGETS[target]))
    if fetch_only:
        return
    output = OUT / f"IamBoss-{MANIFEST['version']}-{target}.zip"
    launcher = "Start-Windows.bat" if win else "Start-Mac.command"
    with zipfile.ZipFile(output.with_suffix(".partial"), "w") as z:
        def add(name, content, executable=False):
            info = zipfile.ZipInfo(f"IamBoss/{name}", (2026, 1, 1, 0, 0, 0))
            info.create_system = 3
            info.external_attr = (0o100755 if executable else 0o100644) << 16
            z.writestr(info, content, zipfile.ZIP_DEFLATED, compresslevel=6)

        for name in [launcher, *FILES]:
            path = ROOT / name
            if not path.resolve().is_relative_to(ROOT) or path.is_symlink():
                raise ValueError(f"Unsafe input: {name}")
            content = path.read_bytes()
            if name.endswith((".command", ".bat", ".txt")):
                content = content.replace(b"\r\n", b"\n")
                if win:
                    content = content.replace(b"\n", b"\r\n")
            add(name, content, name == launcher)
        with (zipfile.ZipFile(node) if win else tarfile.open(node)) as runtime:
            add("runtime/node" + ext, read_member(runtime, tag + ("/node.exe" if win else "/bin/node")), True)
            add("runtime/NODE-LICENSE.txt", read_member(runtime, tag + "/LICENSE"))
        with tarfile.open(cc) as cli:
            add("runtime/ccusage" + ext, read_member(cli, "package/bin/ccusage" + ext), True)
            add("runtime/CCUSAGE-LICENSE.txt", read_member(cli, "package/LICENSE"))
    output.with_suffix(".partial").replace(output)
    print("Built", output.name, flush=True)
    return hashlib.sha256(output.read_bytes()).hexdigest() + "  " + output.name


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--target", choices=TARGETS)
    parser.add_argument("--fetch-only", action="store_true")
    args = parser.parse_args()
    CACHE.mkdir(exist_ok=True, parents=True)
    with ThreadPoolExecutor(max_workers=2) as pool:
        lines = list(pool.map(lambda t: build(t, args.fetch_only), [args.target] if args.target else TARGETS))
    if not args.fetch_only:
        name = f"SHA256SUMS-{args.target}.txt" if args.target else "SHA256SUMS.txt"
        (OUT / name).write_text("\n".join(lines) + "\n", encoding="utf-8", newline="\n")
