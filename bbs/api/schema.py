import strawberry
from django.core.exceptions import ObjectDoesNotExist
from strawberry.extensions import MaxAliasesLimiter, MaxTokensLimiter, QueryDepthLimiter, SchemaExtension
from strawberry_django.optimizer import DjangoOptimizerExtension

from bbs.api.mutations.inventory import InventoryMutations
from bbs.api.mutations.products import ProductsMutations
from bbs.api.mutations.shop import ShopMutations
from bbs.api.mutations.users import UsersMutations
from bbs.api.queries.inventory import InventoryQueries
from bbs.api.queries.shop import ShopQueries
from bbs.api.queries.users import UsersQueries


@strawberry.type
class Query(InventoryQueries, ShopQueries, UsersQueries):
    pass


@strawberry.type
class Mutation(InventoryMutations, ProductsMutations, ShopMutations, UsersMutations):
    pass


class HandleNotFound(SchemaExtension):
    def on_operation(self):
        yield
        result = self.execution_context.result
        if result.errors:
            for error in result.errors:
                if isinstance(error.original_error, ObjectDoesNotExist):
                    error.extensions = {
                        "code": "NOT_FOUND",
                        "model": type(error.original_error).__qualname__.replace(".DoesNotExist", ""),
                    }


# Well above what the frontend asks for, and far below what it takes to keep the server busy
LIMITS = [
    lambda: QueryDepthLimiter(max_depth=8),
    lambda: MaxAliasesLimiter(max_alias_count=15),
    lambda: MaxTokensLimiter(max_token_count=1000),
]

schema = strawberry.Schema(
    query=Query,
    mutation=Mutation,
    # The optimizer fetches what a list refers to in a few queries. Fields that are computed from other columns must
    # say which, with `only`, or each row will fetch them again.
    extensions=[DjangoOptimizerExtension, HandleNotFound, *LIMITS],
)
