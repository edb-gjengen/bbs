import urllib.error

from django.core.management.base import BaseCommand, CommandError, CommandParser

from bbs.models import BarSettings
from bbs.morning_report import as_text, morning_report, post


class Command(BaseCommand):
    """
    Post a report of the last 24 hours' sales to the webhook in the settings, now. Nothing is sent without a webhook,
    or when nothing was sold. For trying the webhook: the web processes send the morning's report themselves
    (bbs.morning_report.start_scheduler).
    """

    def add_arguments(self, parser: CommandParser):
        parser.add_argument("--dry-run", action="store_true", help="Print the report instead of sending it.")

    def handle(self, *args, dry_run=False, **options):  # noqa: ARG002
        report = morning_report()
        if dry_run:
            self.stdout.write(as_text(report) if report else "Nothing was sold in the last 24 hours.")
            return
        webhook = BarSettings.current().report_webhook
        if not webhook:
            self.stdout.write("No webhook in the settings: nothing sent.")
            return
        if report is None:
            self.stdout.write("Nothing was sold in the last 24 hours: nothing sent.")
            return
        try:
            post(webhook, report)
        except (urllib.error.URLError, TimeoutError, ValueError) as error:
            # The link itself is left out: it is all anyone needs to post to the channel
            raise CommandError(f"The morning report could not be sent: {error}") from error
        self.stdout.write("The morning report was sent.")
