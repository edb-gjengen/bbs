from strawberry import Info


def is_staff(info: Info) -> bool:
    user = info.context.request.user
    return user.is_authenticated and user.is_staff
