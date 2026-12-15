from bbs.models import Product


def test_types_and_volumes_are_edited_in_the_product_list(admin_client):
    borg = Product.objects.create(name="Borg", sale_price_int=30, sale_price_ext=35, barcode="123", inventory_amount=7)
    popcorn = Product.objects.create(name="Popcorn", sale_price_int=20, sale_price_ext=25)
    response = admin_client.post(
        "/admin/bbs/product/",
        {
            "form-TOTAL_FORMS": 2,
            "form-INITIAL_FORMS": 2,
            "form-0-id": borg.id,
            "form-0-product_type": "flaske",
            "form-0-volume_liter": "0.275",
            "form-1-id": popcorn.id,
            "form-1-product_type": "snacks",
            "form-1-volume_liter": "",
            "_save": "Save",
        },
    )
    assert response.status_code == 302

    borg.refresh_from_db()
    popcorn.refresh_from_db()
    assert (borg.product_type, str(borg.volume_liter)) == ("flaske", "0.275")
    assert (borg.barcode, borg.inventory_amount) == ("123", 7)
    assert (popcorn.product_type, popcorn.volume_liter) == ("snacks", None)


def test_the_admin_is_in_english_and_the_api_in_norwegian(admin_client):
    Product.objects.create(name="Carlsberg", sale_price_int=30, sale_price_ext=35, country="DK", product_type="boks")
    page = admin_client.get("/admin/bbs/product/").content.decode()
    for english in ("Select product to change", "Show counts", "Denmark", "Can", "For sale"):
        assert english in page
    assert "Danmark" not in page

    query = {"query": "{ allProducts { country { name } } }"}
    response = admin_client.post("/graphql/", query, content_type="application/json")
    assert response.json()["data"]["allProducts"] == [{"country": {"name": "Danmark"}}]
