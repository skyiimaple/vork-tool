#!/usr/bin/python3
"""Receive a verified static-site release on stdin; never load configuration from its archive."""
import datetime
import fcntl
import hashlib
import json
import os
from pathlib import Path, PurePosixPath
import re
import shutil
import subprocess
import sys
import tarfile
import tempfile

NAME = 'vork-tool'
HOST = 'tools.vorkweb.cn'
SITE = 'tool'
ASSETS = SITE + '/assets/'
PAGES = ('index.html',)
ROOTS = {SITE, 'REVISION', 'MANIFEST.json'}
MAX_BYTES = 200_000_000
MAX_ENTRIES = 20000
KEEP_RELEASES = 10


def validate_member(member):
    if member.size < 0:
        raise ValueError('Invalid archive size: ' + member.name)
    raw = member.name.rstrip('/') if member.isdir() else member.name
    path = PurePosixPath(member.name)
    if path.is_absolute() or '..' in path.parts or not path.parts or path.parts[0] not in ROOTS:
        raise ValueError('Invalid archive path: ' + member.name)
    norm = path.as_posix()
    if raw != norm:
        raise ValueError('Non-normalized archive path: ' + member.name)
    # A static site needs only plain files and directories; links and devices are refused.
    if not (member.isfile() or member.isdir()):
        raise ValueError('Unsupported archive entry: ' + member.name)
    member.mode = 0o755 if member.isdir() else 0o644
    member.uid = member.gid = 0
    member.uname = member.gname = 'root'
    return norm


def validate_destination(root, member):
    if not (root / member.name).resolve().is_relative_to(root.resolve()):
        raise ValueError('Archive escapes release')


def extract(stream, release):
    total = 0
    seen = set()
    extract_kwargs = {'set_attrs': True}
    if sys.version_info >= (3, 12):
        extract_kwargs['filter'] = 'fully_trusted'
    with tarfile.open(fileobj=stream, mode='r|gz') as archive:
        for member in archive:
            norm = validate_member(member)
            if norm in seen:
                raise ValueError('Duplicate archive entry: ' + norm)
            seen.add(norm)
            total += member.size
            if total > MAX_BYTES or len(seen) > MAX_ENTRIES:
                raise ValueError('Archive too large')
            validate_destination(release, member)
            archive.extract(member, release, **extract_kwargs)


def verify_files(root, sha):
    revision_file = root / 'REVISION'
    manifest_file = root / 'MANIFEST.json'
    if not revision_file.is_file() or not manifest_file.is_file():
        raise ValueError('Missing release metadata')
    if revision_file.read_text(encoding='utf-8').strip() != sha:
        raise ValueError('Commit does not match release')
    manifest = json.loads(manifest_file.read_text(encoding='utf-8'))['files']
    actual = {p.relative_to(root).as_posix() for p in root.rglob('*') if p.is_file() and p != manifest_file}
    if actual != set(manifest):
        raise ValueError('Manifest file list mismatch')
    for name, digest in manifest.items():
        if hashlib.sha256((root / name).read_bytes()).hexdigest() != digest:
            raise ValueError('Checksum mismatch: ' + name)
    for page in PAGES:
        if not (root / SITE / page).is_file():
            raise ValueError('Missing page: ' + page)


def verify_running(release):
    """Nginx must serve this release's home page over HTTPS."""
    result = subprocess.run(
        ['curl', '-fsS', '--max-time', '15', '--resolve', HOST + ':443:127.0.0.1', 'https://' + HOST + '/'],
        capture_output=True,
    )
    if result.returncode != 0:
        detail = result.stderr.decode('utf-8', errors='replace').strip()
        message = f'Health check failed (curl exit {result.returncode})'
        raise RuntimeError(f'{message}: {detail}' if detail else message)
    if result.stdout != (release / SITE / 'index.html').read_bytes():
        raise RuntimeError('Website does not serve the new release')


def keep_previous_assets(previous, release):
    """Pages cached from the previous release still load its hashed assets after the switch."""
    manifest = previous / 'MANIFEST.json'
    if not manifest.is_file():
        return
    for name in json.loads(manifest.read_text(encoding='utf-8'))['files']:
        source = previous / name
        target = release / name
        if name.startswith(ASSETS) and source.is_file() and not target.exists():
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(source, target)


def switch(root, target):
    temporary = root / 'current.next'
    temporary.unlink(missing_ok=True)
    temporary.symlink_to(target)
    temporary.replace(root / 'current')


def publish(root, release, check=verify_running):
    current = root / 'current'
    previous = current.resolve(strict=True) if current.is_symlink() and current.exists() else None
    if previous:
        (release / 'PREVIOUS').write_text(str(previous) + '\n', encoding='utf-8')
        keep_previous_assets(previous, release)
    switch(root, release)
    try:
        check(release)
    except BaseException:
        if previous:
            switch(root, previous)
            print('Deployment failed; previous release restored', file=sys.stderr)
        else:
            current.unlink()
            print('First deployment failed; nothing is published', file=sys.stderr)
        raise


def prune_releases(root, keep=KEEP_RELEASES):
    """Keep the most recent releases while protecting current and PREVIOUS."""
    if keep <= 0:
        return []
    releases_dir = root / 'releases'
    if not releases_dir.is_dir():
        return []
    protected = set()
    current = root / 'current'
    if current.is_symlink() and current.exists():
        current_target = current.resolve(strict=True)
        protected.add(current_target)
        prev_file = current_target / 'PREVIOUS'
        if prev_file.is_file():
            prev_text = prev_file.read_text(encoding='utf-8').strip()
            if prev_text:
                prev_path = Path(prev_text)
                if prev_path.exists():
                    protected.add(prev_path.resolve(strict=True))
    dirs = [p.resolve(strict=True) for p in releases_dir.iterdir() if p.is_dir() and not p.is_symlink()]
    dirs.sort(key=lambda p: (p.stat().st_mtime_ns, p.name), reverse=True)
    removed = []
    for old in dirs[keep:]:
        if old not in protected:
            shutil.rmtree(old, ignore_errors=True)
            removed.append(old)
    return removed


def main():
    if len(sys.argv) != 2 or not re.fullmatch('[a-f0-9]{40}', sys.argv[1]):
        raise ValueError('Expected a full commit SHA')
    sha = sys.argv[1]
    root = Path('/srv') / NAME
    os.makedirs('/run/lock', exist_ok=True)
    with open('/run/lock/' + NAME + '-deploy.lock', 'w', encoding='utf-8') as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        release = Path(tempfile.mkdtemp(prefix=sha[:12] + '-', dir=root / 'releases'))
        try:
            extract(sys.stdin.buffer, release)
            verify_files(release, sha)
            release.chmod(0o755)
            subprocess.run(['nginx', '-t'], check=True)
            publish(root, release)
        except BaseException:
            shutil.rmtree(release, ignore_errors=True)
            raise
        (release / 'DEPLOYED_AT').write_text(datetime.datetime.now(datetime.timezone.utc).isoformat() + '\n', encoding='utf-8')
        prune_releases(root)
        print('Deployed ' + sha + ' to ' + str(release))


if __name__ == '__main__':
    main()
