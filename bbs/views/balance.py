from decimal import Decimal

from django.contrib.auth import get_user_model
from django.shortcuts import render
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_GET

# Fewer letters than this would find too many people
MIN_QUERY_LENGTH = 3
# More matches than this shows none, so that nobody can list everyone with short searches
MAX_MATCHES = 10
NO_BREAK_SPACE = chr(0x00A0)
MINUS_SIGN = chr(0x2212)


def format_balance(amount: Decimal) -> str:
    """1 234,50 kr, with a non-breaking space between the thousands and a real minus sign."""
    text = f"{abs(amount):,.2f}".replace(",", NO_BREAK_SPACE).replace(".", ",")
    return f"{MINUS_SIGN if amount < 0 else ''}{text}{NO_BREAK_SPACE}kr"


@require_GET
@never_cache
def balance_lookup(request):
    """
    Public: anyone can look up a person's balance by name, without a login.

    It shows nobody until a name is searched for, and nobody when the search matches many.
    nginx lets only this path through without its login, so it must stay self-contained.
    """
    query = " ".join(request.GET.get("q", "").split())
    context = {"query": query, "min_length": MIN_QUERY_LENGTH, "max_matches": MAX_MATCHES, "results": None}
    if not query:
        return render(request, "bbs/saldo.html", context)
    if len(query) < MIN_QUERY_LENGTH:
        context["too_short"] = True
        return render(request, "bbs/saldo.html", context)

    # Matched in Python, since SQLite only ignores the case of a to z, and "åse" must find Åse
    words = query.casefold().split()
    people = (
        get_user_model()
        .objects.filter(profile__isnull=False, is_active=True)
        .select_related("profile")
        .order_by("first_name", "last_name", "pk")
    )
    matches = []
    for person in people.iterator():
        names = (person.first_name.casefold(), person.last_name.casefold())
        if all(any(word in name for name in names) for word in words):
            matches.append(person)
            if len(matches) > MAX_MATCHES:
                break

    if len(matches) > MAX_MATCHES:
        context["too_many"] = True
    else:
        context["results"] = [
            {
                "name": person.get_full_name(),
                "balance": format_balance(person.profile.balance),
                "negative": person.profile.balance < 0,
            }
            for person in matches
        ]
    return render(request, "bbs/saldo.html", context)
