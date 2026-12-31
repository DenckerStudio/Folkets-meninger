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


def stage(*args, limit=10000000, expected=0, fail_sync=0):
    cmd = [sys.executable, Path(__file__).with_name("stage-backup.py"), target,
           volume, label, str(limit), "1000000", *args]
    if fail_sync:
        # Inject a real CLI failure at each durability barrier in a child process.
        cmd[1:1] = ["-c", f"""
import os, runpy, sys
sync = os.fsync
calls = iter(range(1, 10))
def fail(fd):
    if next(calls) == {fail_sync}:
        raise OSError("synthetic fsync failure")
    sync(fd)
os.fsync = fail
sys.argv.pop(0)
runpy.run_path(sys.argv[0], run_name="__main__")
"""]
    before = set(target.iterdir())
    proc = subprocess.run(cmd, env=env, capture_output=True, text=True)
    assert proc.returncode == expected, proc.stderr
    if expected:
        assert not proc.stdout
        added = set(target.iterdir()) - before
        if fail_sync:
            assert len(added) == 1
        assert all(p.suffix == ("" if fail_sync == 4 else ".partial") for p in added)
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
for barrier in range(1, 5):
    stage("sqlite", source, expected=1, fail_sync=barrier)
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


def start_cluster(name, user):
    cluster = root / name
    run("initdb", "-D", cluster, "-U", user, "--no-locale", "--auth-local=trust", "--auth-host=reject")
    run("pg_ctl", "-D", cluster, "-l", root / "log", "-o", f"-h '' -k {root}", "-w", "start")
    return cluster


conn = ["-h", root, "-p", "5432"]
sql = ["psql", *conn, "-XAtq", "-v", "ON_ERROR_STOP=1"]
cluster = start_cluster("original", args[2])
try:
    run(*sql, "-d", "postgres", "-c",
        "create role demo_owner; create role demo_reader; create table t(x integer); "
        "insert into t values(42); alter table t owner to demo_owner; grant select on t to demo_reader")
    archive = stage("postgres", *args)
    roles = stage("globals", *args)
finally:
    run("pg_ctl", "-D", cluster, "-w", "stop")

# Only this synthetic, empty target receives the complete globals script.
cluster = start_cluster("restored", "restore_admin")
try:
    admin = ["-U", "restore_admin"]
    run(*sql, *admin, "-d", "postgres", "-f", roles)
    run("createdb", *conn, *admin, "exercise")
    run("pg_restore", *conn, *admin, "--exit-on-error", "--single-transaction", "-d", "exercise", archive)
    result = run(*sql, *admin, "-d", "exercise", "-c",
                 "select relowner::regrole from pg_class where oid='public.t'::regclass; "
                 "set role demo_reader; select x, has_table_privilege('public.t','INSERT') from t")
    assert result == "demo_owner\n42|f", result
    print("Postgres globals, owner, SELECT, no INSERT and restored row OK")
finally:
    run("pg_ctl", "-D", cluster, "-w", "stop")
