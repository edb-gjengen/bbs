from django.contrib import admin
from django.core.exceptions import PermissionDenied
from django.shortcuts import redirect
from django.urls import reverse

from bbs.models import (
    BarSettings,
    Card,
    InventoryTransaction,
    Order,
    OrderLine,
    Product,
    Transaction,
    UserProfile,
)


@admin.register(Product)
class ProductAdmin(admin.ModelAdmin):
    list_display = ["name", "product_type", "volume_liter", "country", "active", "inventory_amount", "barcode"]
    # Filled in for many products at a time, right in the list
    list_editable = ["product_type", "volume_liter"]
    list_filter = ["active", "product_type", "country"]
    search_fields = ["name", "barcode"]


@admin.register(Card)
class CardAdmin(admin.ModelAdmin):
    list_display = ["uid", "user", "label", "created"]
    search_fields = ["uid", "label", "user__first_name", "user__last_name", "user__email"]
    autocomplete_fields = ["user"]


admin.site.register(InventoryTransaction)
admin.site.register(Order)
admin.site.register(OrderLine)
admin.site.register(Transaction)
admin.site.register(UserProfile)


@admin.register(BarSettings)
class BarSettingsAdmin(admin.ModelAdmin):
    """The one row of settings: the list goes straight to it, and it can't be added to or deleted."""

    def has_add_permission(self, request):  # noqa: ARG002
        return False

    def has_delete_permission(self, request, obj=None):  # noqa: ARG002
        return False

    def changelist_view(self, request, extra_context=None):  # noqa: ARG002
        if not self.has_view_or_change_permission(request):
            raise PermissionDenied
        bar_settings, _ = BarSettings.objects.get_or_create(pk=1)
        return redirect(reverse("admin:bbs_barsettings_change", args=[bar_settings.pk]))
