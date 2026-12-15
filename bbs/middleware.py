from django.urls import reverse
from django.utils import translation


def admin_in_english(get_response):
    """
    The Django admin is in English, while the rest of the site is in Norwegian.

    Set here and not with LANGUAGE_CODE, which also decides the language of what the API returns.
    """

    def middleware(request):
        if not request.path.startswith(reverse("admin:index")):
            return get_response(request)
        with translation.override("en"):
            return get_response(request)

    return middleware
