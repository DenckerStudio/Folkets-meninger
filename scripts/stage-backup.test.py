"""Synthetic offline exercise. Leaves its private test directory for manual review."""
import hashlib
import json
import os
from pathlib import Path
import pwd
import sqlite3
import subprocess
import sys
import tempfile
import uuid

os.umask(0o077)
root = Path(tempfile.mkdtemp(prefix="fm-test-", dir="/tmp"))
print(root, flush=True)
target = root / "stage"
target.mkdir()
volume, label = str(uuid.uuid4()), str(uuid.uuid4())
source = root / "source"
env = {"PATH": os.environ["PATH"], "LC_ALL": "C"}


def stage(*args, limit=10000000, expected=0):
    cmd = [sys.executable, Path(__file__).with_name("stage-backup.py"), target,
           volume, label, str(limit), "1000000", *args]
    before = set(target.iterdir())
    proc = subprocess.run(cmd, env=env, capture_output=True, text=True)
    assert proc.returncode == expected, proc.stderr
    if expected:
        assert not proc.stdout and all(p.suffix == ".partial" for p in set(target.iterdir()) - before)
        return
    run = target / proc.stdout.strip()
    m = json.loads((run / "manifest.json").read_text())
    file = run / m["file"]
    assert m["source"] == label and m["kind"] == args[0]
    assert file.stat().st_size == m["bytes"] <= limit
    assert hashlib.sha256(file.read_bytes()).hexdigest() == m["sha256"]
    return file


db = sqlite3.connect(source)
db.executescript("pragma journal_mode=wal; create table t(x); insert into t values(42);")
marker = target / ".backup-volume"
stage("sqlite", source, expected=1)
marker.write_text(str(uuid.uuid4()) + "\n")
stage("sqlite", source, expected=1)
assert list(target.iterdir()) == [marker]
marker.write_text(volume + "\n")
stage("sqlite", source, limit=10**18, expected=1)
assert list(target.iterdir()) == [marker]
stage("sqlite", source, limit=4096, expected=1)
stage("sqlite", root / "absent", expected=1)
copy = sqlite3.connect(stage("sqlite", source).as_uri() + "?mode=ro", uri=True)
assert copy.execute("select * from t").fetchall() == [(42,)]
copy.close()
db.close()
print("SQLite WAL and guards OK")
if sys.argv[1:] == ["--sqlite-only"]:
    sys.exit()


def run(*args):
    return subprocess.check_output(args, env=env, text=True).strip()


args = [root, "5432", pwd.getpwuid(os.getuid()).pw_name, "postgres"]
stage("postgres", *args, expected=1)
stage("globals", *args, expected=1)
print("Missing socket guards OK", flush=True)
if sys.argv[1:] == ["--guards-only"]:
    sys.exit()

cluster = root / "cluster"
run("initdb", "-D", cluster, "--no-locale", "--auth-local=trust", "--auth-host=reject")
run("pg_ctl", "-D", cluster, "-l", root / "log", "-o", f"-h '' -k {root}", "-w", "start")
try:
    conn = ["-h", root, "-p", "5432"]
    run("psql", *conn, "-XAt", "-v", "ON_ERROR_STOP=1", "-d", "postgres", "-c",
        "create table t(x integer); insert into t values(42)")
    archive = stage("postgres", *args)
    assert "CREATE ROLE" in stage("globals", *args).read_text()
    run("createdb", *conn, "exercise")
    run("pg_restore", *conn, "--exit-on-error", "-d", "exercise", archive)
    assert run("psql", *conn, "-XAt", "-d", "exercise", "-c", "select * from t") == "42"
    print("Postgres restore and globals OK")
finally:
    run("pg_ctl", "-D", cluster, "-w", "stop")
