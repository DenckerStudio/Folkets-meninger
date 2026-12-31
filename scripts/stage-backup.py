"""Linux, Python 3.11+. See docs/ops/backup-restore.md."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import resource
import shutil
import sqlite3
import subprocess
import time
import uuid


def require(condition):
    if not condition:
        raise ValueError


def snapshot(source, dest):
    with sqlite3.connect(source.as_uri() + "?mode=ro", uri=True) as db:
        require(db.execute("PRAGMA page_count").fetchone()[0] > 0)
        deadline = time.monotonic() + 1800

        def progress(*_):
            require(time.monotonic() < deadline)

        with sqlite3.connect(dest) as out:
            db.backup(out, pages=256, progress=progress)
            require(out.execute("PRAGMA journal_mode=DELETE").fetchone()[0] == "delete")
            require(out.execute("PRAGMA integrity_check").fetchall() == [("ok",)])
        out.close()
    db.close()


def sync_directory(path):
    fd = os.open(path, os.O_DIRECTORY | os.O_RDONLY)
    try:
        os.fsync(fd)
    finally:
        os.close(fd)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("target", type=Path)
    parser.add_argument("volume", type=uuid.UUID)
    parser.add_argument("label", type=uuid.UUID)
    parser.add_argument("max_bytes", type=int)
    parser.add_argument("reserve_bytes", type=int)
    kinds = parser.add_subparsers(required=True, dest="kind")
    kinds.add_parser("sqlite").add_argument("source", type=Path)
    for kind in ("postgres", "globals"):
        pg = kinds.add_parser(kind)
        pg.add_argument("socket", type=Path)
        pg.add_argument("port", type=int)
        pg.add_argument("user")
        pg.add_argument("database")
    args = parser.parse_args()
    os.umask(0o077)
    root = args.target
    require(root.is_absolute() and root.resolve(strict=True) == root)
    os.chdir(root)
    info = os.stat(".")
    require(info.st_uid == os.geteuid() and info.st_mode & 0o777 == 0o700)
    marker = Path(".backup-volume")
    require(marker.is_file() and not marker.is_symlink())
    require(marker.read_bytes() == f"{args.volume}\n".encode())
    require(args.max_bytes >= 4096 and args.reserve_bytes > 0)
    require(shutil.disk_usage(".").free >= args.max_bytes + args.reserve_bytes + 65536)
    resource.setrlimit(resource.RLIMIT_FSIZE, (args.max_bytes,) * 2)

    run = uuid.uuid4().hex
    work = Path(run + ".partial")
    work.mkdir()
    started = int(time.time())
    dest = work / {"postgres": "db.dump", "globals": "globals.sql", "sqlite": "db.sqlite"}[args.kind]
    if args.kind == "sqlite":
        require(args.source.is_absolute() and args.source.is_file())
        require(args.source.resolve() == args.source)
        snapshot(args.source, dest)
    else:
        require(args.socket.is_absolute() and args.socket.is_dir() and "," not in str(args.socket))
        require(all(re.fullmatch(r"[a-zA-Z_][a-zA-Z_0-9-]*", name)
                    for name in (args.user, args.database)))
        env = {"PATH": os.environ["PATH"], "PGCONNECT_TIMEOUT": "10"}
        common = ["-w", "-h", str(args.socket), "-p", str(args.port), "-U", args.user]
        cmd = (["pg_dump", "-Fc", "-d", args.database] if args.kind == "postgres"
               else ["pg_dumpall", "--globals-only", "--no-role-passwords", "-l", args.database])
        with dest.open("xb") as output:
            subprocess.run(cmd + common, env=env, stdout=output, stderr=subprocess.DEVNULL,
                           check=True, timeout=7200)
        if args.kind == "postgres":
            subprocess.run(["pg_restore", "--list", str(dest)], env=env,
                           stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=True)

    size = dest.stat().st_size
    require(0 < size <= args.max_bytes and list(work.iterdir()) == [dest])
    with dest.open("rb") as f:
        os.fsync(f.fileno())
        digest = hashlib.file_digest(f, "sha256").hexdigest()
    manifest = dict(source=str(args.label), kind=args.kind, file=dest.name, bytes=size,
                    started=started, finished=int(time.time()), sha256=digest)
    with (work / "manifest.json").open("x") as f:
        f.write(json.dumps(manifest) + "\n")
        f.flush()
        os.fsync(f.fileno())
    sync_directory(work)
    require(shutil.disk_usage(".").free >= args.reserve_bytes)
    work.rename(run)
    sync_directory(".")
    print(run, flush=True)


if __name__ == "__main__":
    try:
        main()
    except Exception:
        raise SystemExit("Backup staging failed. Inspect target, capacity and source locally.") from None
