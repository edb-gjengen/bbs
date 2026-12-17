import django.db.models.deletion
import django.utils.timezone
from django.conf import settings
from django.db import migrations, models
from django.db.models import F


def as_registered(apps, schema_editor):
    """Until now, it was registered by the one who bought it, and nobody has said it was on another day."""
    transactions = apps.get_model("bbs", "InventoryTransaction").objects.using(schema_editor.connection.alias)
    transactions.update(bought_by=F("user"))
    # Not in the database, which may not know the time zones
    changed = []
    for each in transactions.only("pk", "created"):
        each.bought_on = django.utils.timezone.localdate(each.created)
        changed.append(each)
    transactions.bulk_update(changed, ["bought_on"], batch_size=300)


class Migration(migrations.Migration):
    dependencies = [
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
        ("bbs", "0014_index_created"),
    ]

    operations = [
        migrations.AddField(
            model_name="inventorytransaction",
            name="bought_by",
            field=models.ForeignKey(
                null=True,
                on_delete=django.db.models.deletion.PROTECT,
                related_name="inventory_purchases",
                to=settings.AUTH_USER_MODEL,
            ),
        ),
        migrations.AddField(
            model_name="inventorytransaction",
            name="bought_on",
            field=models.DateField(null=True),
        ),
        migrations.RunPython(as_registered, migrations.RunPython.noop),
        migrations.AlterField(
            model_name="inventorytransaction",
            name="bought_by",
            field=models.ForeignKey(
                blank=True,
                help_text="Leave empty if it was the one registering it.",
                on_delete=django.db.models.deletion.PROTECT,
                related_name="inventory_purchases",
                to=settings.AUTH_USER_MODEL,
            ),
        ),
        migrations.AlterField(
            model_name="inventorytransaction",
            name="bought_on",
            field=models.DateField(db_index=True, default=django.utils.timezone.localdate),
        ),
    ]
