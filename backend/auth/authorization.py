
from backend.auth.token_utils import decode_access_token
from backend.database.db_client import dynamodb


users_table = dynamodb.Table("Users")


def get_authenticated_user(token: str):
    """
    Validate JWT and retrieve the active user from DynamoDB.
    """

    payload = decode_access_token(token)

    if not payload:
        raise PermissionError("Invalid or expired access token")

    user_id = payload.get("sub")

    if not user_id:
        raise PermissionError("Invalid token payload")

    response = users_table.get_item(
        Key={"user_id": user_id}
    )

    user = response.get("Item")

    if not user:
        raise PermissionError("User not found")

    if not user.get("is_active", True):
        raise PermissionError("User account is disabled")

    return user


def require_role(token: str, allowed_roles: list[str]):
    """
    Allow access only to users with the specified roles.
    """

    user = get_authenticated_user(token)

    if user.get("role") not in allowed_roles:
        raise PermissionError(
            f"Access denied. Required roles: {allowed_roles}"
        )

    return user
