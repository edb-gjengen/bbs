import os

from django.core.wsgi import get_wsgi_application

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "bbs.settings")

application = get_wsgi_application()

# After setup, which the import needs. In every web process, whatever serves it: the first to see the report due sends it
from bbs.morning_report import start_scheduler  # noqa: E402

start_scheduler()
