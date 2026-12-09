from django.contrib import admin

from bbs.models import (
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
    list_display = ["name", "active", "inventory_amount", "barcode"]
    list_filter = ["active"]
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
