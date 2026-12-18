from decimal import Decimal

from django import forms
from django.contrib import admin, messages
from django.contrib.auth import get_user_model
from django.contrib.auth.admin import UserAdmin
from django.contrib.auth.forms import UserChangeForm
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
    namesake,
)

NAME_TAKEN = "Someone with a balance already has this name. Add something that tells them apart, like a middle name or an initial."


class KeepsSalesAdmin(admin.ModelAdmin):
    """
    For forms with numbers that sales and deposits change while somebody has the form open.

    Saving the form leaves them as they are in the database, unless they were changed in the form itself.
    """

    changed_by_sales: tuple[str, ...] = ()

    def formfield_for_dbfield(self, db_field, request, **kwargs):
        field = super().formfield_for_dbfield(db_field, request, **kwargs)
        if db_field.name in self.changed_by_sales:
            # The form remembers what it showed. Otherwise Django compares with what is in the database by now, and
            # takes an old number for a change.
            field.show_hidden_initial = True
        return field

    def save_model(self, request, obj, form, change):
        if not change:
            super().save_model(request, obj, form, change)
            return
        untouched = set(self.changed_by_sales) - set(form.changed_data)
        fields = [field.name for field in self.opts.concrete_fields if not field.primary_key]
        obj.save(update_fields=[name for name in fields if name not in untouched])


@admin.register(Product)
class ProductAdmin(KeepsSalesAdmin):
    changed_by_sales = ("inventory_amount", "active")
    list_display = [
        "name",
        "product_type",
        "menu_group",
        "volume_liter",
        "country",
        "active",
        "inventory_amount",
        "always_in_stock",
        "barcode",
    ]
    # Filled in for many products at a time, right in the list
    list_editable = ["product_type", "menu_group", "volume_liter"]
    list_filter = ["active", "always_in_stock", "product_type", "menu_group", "country"]
    search_fields = ["name", "barcode"]

    def save_model(self, request, obj, form, change):
        # Most likely sold out on paper, and should be on the menu again. Unless "For sale" was changed as well.
        if "always_in_stock" in form.changed_data and obj.always_in_stock and "active" not in form.changed_data:
            obj.active = True
            form.changed_data.append("active")
        super().save_model(request, obj, form, change)


@admin.register(Card)
class CardAdmin(admin.ModelAdmin):
    list_display = ["uid", "user", "label", "created"]
    search_fields = ["uid", "label", "user__first_name", "user__last_name", "user__email"]
    autocomplete_fields = ["user"]


class UndoOnDeleteAdmin(admin.ModelAdmin):
    """For what has changed a balance or the stock: deleting it changes them back."""

    def delete_model(self, request, obj):
        obj.undo()
        self._tell(request)

    def delete_queryset(self, request, queryset):
        for obj in queryset:
            obj.undo()
        self._tell(request)

    def _tell(self, request):
        self.message_user(request, "Balances and stock were adjusted to match.", messages.INFO)


class OrderLineInline(admin.TabularInline):
    model = OrderLine
    can_delete = False

    def has_add_permission(self, request, obj=None):  # noqa: ARG002
        return False

    def has_change_permission(self, request, obj=None):  # noqa: ARG002
        return False


@admin.register(Order)
class OrderAdmin(UndoOnDeleteAdmin):
    """Orders are made in the app. A wrong one is deleted here and made again, so balances and stock stay right."""

    list_display = ["__str__", "payment_method", "vipps_recipient", "created"]
    list_filter = ["payment_method", "vipps_recipient"]
    inlines = [OrderLineInline]

    def has_add_permission(self, request):  # noqa: ARG002
        return False

    def has_change_permission(self, request, obj=None):  # noqa: ARG002
        return False


@admin.register(Transaction)
class TransactionAdmin(UndoOnDeleteAdmin):
    """A wrong deposit is deleted and made again, rather than changed."""

    def has_change_permission(self, request, obj=None):  # noqa: ARG002
        return False

    list_display = ["__str__", "payment_method", "vipps_recipient", "created"]
    list_filter = ["payment_method", "vipps_recipient"]

    def formfield_for_foreignkey(self, db_field, request, **kwargs):
        if db_field.name == "user":
            # Only they have a balance
            kwargs["queryset"] = get_user_model().objects.filter(profile__isnull=False)
        elif db_field.name == "vipps_recipient":
            kwargs["queryset"] = get_user_model().objects.filter(profile__vipps_recipient=True)
        return super().formfield_for_foreignkey(db_field, request, **kwargs)

    def save_model(self, request, obj, form, change):
        super().save_model(request, obj, form, change)
        UserProfile.adjust_balance(obj.user, obj.amount)


class InventoryTransactionForm(forms.ModelForm):
    """Shows the unit price in kroner and øre. It has more decimals when a pack's price didn't divide evenly."""

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        if self.instance.pk:
            self.exact_unit_price = self.instance.unit_price
            self.initial["unit_price"] = self.exact_unit_price.quantize(Decimal("0.01"))

    def clean_unit_price(self):
        """The exact price is kept, unless another one was entered."""
        unit_price = self.cleaned_data["unit_price"]
        if self.instance.pk and unit_price == self.initial["unit_price"]:
            return self.exact_unit_price
        return unit_price


@admin.register(InventoryTransaction)
class InventoryTransactionAdmin(UndoOnDeleteAdmin):
    form = InventoryTransactionForm

    def get_readonly_fields(self, request, obj=None):  # noqa: ARG002
        # These have changed the stock. The price and the comment can be corrected.
        return ["product", "amount"] if obj else []

    def save_model(self, request, obj, form, change):
        super().save_model(request, obj, form, change)
        if not change:
            obj.product.adjust_inventory(obj.amount)


class UserProfileForm(forms.ModelForm):
    """Giving someone a balance puts them in the lists, so their name must not be taken."""

    class Meta:
        model = UserProfile
        fields = ["user", "balance", "vipps_recipient", "image"]

    def clean(self):
        cleaned_data = super().clean()
        user = cleaned_data.get("user")
        if user and namesake(user.first_name, user.last_name, exclude_pk=user.pk):
            self.add_error("user", NAME_TAKEN)
        return cleaned_data


@admin.register(UserProfile)
class UserProfileAdmin(KeepsSalesAdmin):
    form = UserProfileForm
    changed_by_sales = ("balance",)
    list_display = ["__str__", "balance", "vipps_recipient"]
    list_filter = ["vipps_recipient"]


admin.site.unregister(get_user_model())


class PersonChangeForm(UserChangeForm):
    """Nobody with a balance may have the same name as someone else who has one. Admin logins don't count."""

    def clean(self):
        cleaned_data = super().clean()
        first_name, last_name = cleaned_data.get("first_name", ""), cleaned_data.get("last_name", "")
        has_balance = UserProfile.objects.filter(user_id=self.instance.pk).exists()
        if has_balance and namesake(first_name, last_name, exclude_pk=self.instance.pk):
            self.add_error("last_name", NAME_TAKEN)
        return cleaned_data


@admin.register(get_user_model())
class PersonAdmin(UserAdmin):
    form = PersonChangeForm

    def save_model(self, request, obj, form, change):
        super().save_model(request, obj, form, change)
        # People can be created without an email, so this may be when there is one to find a picture by.
        # Only the picture is written, so that the balance isn't
        UserProfile.objects.filter(user=obj, image="").update(image=UserProfile(user=obj).image_url())


@admin.register(BarSettings)
class BarSettingsAdmin(admin.ModelAdmin):
    """The one row of settings: the list goes straight to it, and it can't be added to or deleted."""

    fieldsets = [
        (None, {"fields": ["bong_value", "saldo_max", "vipps_minimum"]}),
        (
            "Menu",
            {"fields": ["menu_title", "menu_flags", "menu_icons", "menu_grouped", "menu_sort", "menu_price_dash"]},
        ),
        ("Morning report", {"fields": ["report_webhook", "report_time"]}),
    ]

    def has_add_permission(self, request):  # noqa: ARG002
        return False

    def has_delete_permission(self, request, obj=None):  # noqa: ARG002
        return False

    def changelist_view(self, request, extra_context=None):  # noqa: ARG002
        if not self.has_view_or_change_permission(request):
            raise PermissionDenied
        bar_settings, _ = BarSettings.objects.get_or_create(pk=1)
        return redirect(reverse("admin:bbs_barsettings_change", args=[bar_settings.pk]))
