import hashlib
import importlib.util
import io
import json
import os
from pathlib import Path
import subprocess
import tarfile
import tempfile
import unittest
from unittest import mock

spec = importlib.util.spec_from_file_location('release', Path(__file__).with_name('deploy-release.py'))
release = importlib.util.module_from_spec(spec)
spec.loader.exec_module(release)

SHA = 'a' * 40
SITE = release.SITE
ASSETS = release.ASSETS
PAGES = {SITE + '/' + page: page.encode() for page in release.PAGES}


def write_release(root, files, sha=SHA):
    """Lay out a release the way package-release.sh does."""
    for name, content in files.items():
        path = root / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(content)
    (root / 'REVISION').write_text(sha + '\n')
    digests = {
        str(p.relative_to(root)): hashlib.sha256(p.read_bytes()).hexdigest()
        for p in root.rglob('*')
        if p.is_file()
    }
    (root / 'MANIFEST.json').write_text(json.dumps({'files': digests}) + '\n')


def archive_of(root):
    stream = io.BytesIO()
    with tarfile.open(fileobj=stream, mode='w:gz') as archive:
        for name in (SITE, 'REVISION', 'MANIFEST.json'):
            archive.add(root / name, arcname=name)
    stream.seek(0)
    return stream


class DeploymentTests(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.root = Path(directory.name).resolve()

    def test_rejects_archive_traversal_and_unknown_roots(self):
        for name in ['../' + SITE, '/etc/passwd', SITE + '/../../nginx.conf', 'nginx.conf']:
            with self.assertRaises(ValueError):
                release.validate_member(tarfile.TarInfo(name))

    def test_rejects_links_and_devices(self):
        for kind in (tarfile.SYMTYPE, tarfile.LNKTYPE, tarfile.CHRTYPE, tarfile.FIFOTYPE):
            member = tarfile.TarInfo(SITE + '/entry')
            member.type = kind
            member.linkname = 'index.html'
            with self.assertRaises(ValueError):
                release.validate_member(member)

    def test_normalizes_archive_permissions(self):
        directory = tarfile.TarInfo(SITE)
        directory.type = tarfile.DIRTYPE
        directory.mode = 0o700
        release.validate_member(directory)
        self.assertEqual(directory.mode, 0o755)
        file = tarfile.TarInfo(SITE + '/index.html')
        file.mode = 0o777
        release.validate_member(file)
        self.assertEqual(file.mode, 0o644)

    def test_packaged_archive_extracts_and_verifies(self):
        source = self.root / 'source'
        write_release(source, {**PAGES, ASSETS + 'app.js': b'js'})
        target = self.root / 'target'
        target.mkdir()
        release.extract(archive_of(source), target)
        release.verify_files(target, SHA)
        self.assertEqual((target / ASSETS / 'app.js').read_bytes(), b'js')

    def test_rejects_tampered_extra_and_mismatched_releases(self):
        tampered = self.root / 'tampered'
        write_release(tampered, PAGES)
        (tampered / SITE / 'index.html').write_bytes(b'changed')
        extra = self.root / 'extra'
        write_release(extra, PAGES)
        (extra / SITE / 'unlisted.html').write_bytes(b'unlisted')
        incomplete = self.root / 'incomplete'
        write_release(incomplete, {ASSETS + 'app.js': b'js'})
        for root in (tampered, extra, incomplete):
            with self.assertRaises(ValueError):
                release.verify_files(root, SHA)
        intact = self.root / 'intact'
        write_release(intact, PAGES)
        with self.assertRaises(ValueError):
            release.verify_files(intact, 'b' * 40)

    def test_failed_health_check_restores_previous_release(self):
        old = self.root / 'old'
        new = self.root / 'new'
        write_release(old, PAGES)
        write_release(new, PAGES)
        (self.root / 'current').symlink_to(old)

        def check(_release):
            raise RuntimeError('unhealthy')

        with self.assertRaises(RuntimeError):
            release.publish(self.root, new, check)
        self.assertEqual((self.root / 'current').resolve(), old)

    def test_failed_first_release_publishes_nothing(self):
        new = self.root / 'new'
        write_release(new, PAGES)

        def check(_release):
            raise RuntimeError('unhealthy')

        with self.assertRaises(RuntimeError):
            release.publish(self.root, new, check)
        self.assertFalse((self.root / 'current').is_symlink())

    def test_successful_release_switches_and_keeps_one_generation_of_assets(self):
        first = self.root / 'first'
        second = self.root / 'second'
        third = self.root / 'third'
        write_release(first, {**PAGES, ASSETS + 'one.js': b'1', ASSETS + 'shared.js': b'first'})
        write_release(second, {**PAGES, ASSETS + 'two.js': b'2', ASSETS + 'shared.js': b'second'})
        write_release(third, {**PAGES, ASSETS + 'three.js': b'3'})
        checked = []
        for target in (first, second, third):
            release.publish(self.root, target, checked.append)
        self.assertEqual(checked, [first, second, third])
        self.assertEqual((self.root / 'current').resolve(), third)
        self.assertEqual((second / 'PREVIOUS').read_text().strip(), str(first))
        # The new release wins on a name clash, and assets older than one release are dropped.
        self.assertEqual((second / ASSETS / 'shared.js').read_bytes(), b'second')
        self.assertTrue((second / ASSETS / 'one.js').is_file())
        self.assertEqual(
            sorted(p.name for p in (third / ASSETS).iterdir()),
            ['shared.js', 'three.js', 'two.js'],
        )

    def test_rejects_non_normalized_negative_and_duplicate_entries(self):
        for bad in ('./' + SITE + '/index.html', SITE + '//index.html'):
            with self.assertRaises(ValueError):
                release.validate_member(tarfile.TarInfo(bad))
        negative = tarfile.TarInfo(SITE + '/index.html')
        negative.size = -1
        with self.assertRaises(ValueError):
            release.validate_member(negative)

        stream = io.BytesIO()
        with tarfile.open(fileobj=stream, mode='w:gz') as archive:
            for body in (b'first', b'second'):
                info = tarfile.TarInfo(SITE + '/index.html')
                info.size = len(body)
                archive.addfile(info, io.BytesIO(body))
        stream.seek(0)
        target = self.root / 'dup'
        target.mkdir()
        with self.assertRaises(ValueError):
            release.extract(stream, target)

    def test_dangling_current_symlink_does_not_block_publish(self):
        (self.root / 'current').symlink_to(self.root / 'missing-release')
        new = self.root / 'new'
        write_release(new, PAGES)
        checked = []
        release.publish(self.root, new, checked.append)
        self.assertEqual(checked, [new])
        self.assertEqual((self.root / 'current').resolve(), new)
        self.assertFalse((new / 'PREVIOUS').exists())

    def test_verify_running_includes_curl_stderr_on_failure(self):
        rel = self.root / 'rel'
        write_release(rel, PAGES)
        failed = subprocess.CompletedProcess(['curl'], returncode=60, stdout=b'', stderr=b'SSL certificate problem\n')
        with mock.patch.object(release.subprocess, 'run', return_value=failed):
            with self.assertRaises(RuntimeError) as ctx:
                release.verify_running(rel)
        self.assertIn('curl exit 60', str(ctx.exception))
        self.assertIn('SSL certificate problem', str(ctx.exception))

    def test_prune_releases_keeps_recent_and_protects_current_and_previous(self):
        releases_dir = self.root / 'releases'
        releases_dir.mkdir()
        created = []
        for idx, mtime in enumerate((1000, 2000, 3000, 4000), start=1):
            rel = releases_dir / ('r' + str(idx))
            write_release(rel, PAGES)
            os.utime(rel, (mtime, mtime))
            created.append(rel)
        r1, r2, r3, r4 = created
        (r4 / 'PREVIOUS').write_text(str(r1) + '\n', encoding='utf-8')
        (self.root / 'current').symlink_to(r4)

        self.assertEqual(release.prune_releases(self.root, keep=0), [])
        self.assertEqual(sorted(p.name for p in releases_dir.iterdir()), ['r1', 'r2', 'r3', 'r4'])

        removed = release.prune_releases(self.root, keep=2)
        self.assertEqual([p.name for p in removed], ['r2'])
        self.assertEqual(sorted(p.name for p in releases_dir.iterdir()), ['r1', 'r3', 'r4'])


if __name__ == '__main__':
    unittest.main()
