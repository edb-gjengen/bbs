import os
import subprocess
import sys

from django.conf import settings


def test_production_settings_load_with_sentry(tmp_path):
    """In a process of its own, since Django can't change settings along the way. Nothing is sent to the address."""
    env = {
        "PATH": os.environ["PATH"],
        "DJANGO_SETTINGS_MODULE": "bbs.settings_prod",
        "SECRET_KEY": "test",
        "ALLOWED_HOSTS": "localhost",
        "DATA_DIR": str(tmp_path),
        "SENTRY_DSN": "http://key@127.0.0.1:9/1",
    }
    done = subprocess.run(
        [sys.executable, "manage.py", "check"],
        cwd=settings.BASE_DIR,
        env=env,
        capture_output=True,
        text=True,
        check=False,
    )
    assert done.returncode == 0, done.stderr
