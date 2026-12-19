
from datetime import datetime, timezone
from uuid import uuid4

from backend.database.db_client import dynamodb
from backend.auth.password_utils import hash_password, verify_password
from backend.auth.token_utils import create_access_token


users_table = dynamodb.Table("Users")
centres_table = dynamodb.Table("CollectionCentres")

ALLOWED_ROLES = {
    "reporter",
    "shelter",
    "collection_centre",
    "volunteer",
}


def register_user(name: str, email: str, password: str, role: str, organization: str = ""):
    name = name.strip()
    email = email.strip().lower()
    role = role.strip().lower()
    if role in ["shelter", "collection_centre"] and not organization:
        raise ValueError("Organization name is required")
    if not name or not email:
        raise ValueError("Name and email are required")

    if "@" not in email:
        raise ValueError("Invalid email address")

    if role not in ALLOWED_ROLES:
        raise ValueError("Invalid registration role")

    if len(password) < 8:
        raise ValueError("Password must contain at least 8 characters")

    response = users_table.scan(
        FilterExpression="#email = :email",
        ExpressionAttributeNames={"#email": "email"},
        ExpressionAttributeValues={":email": email},
    )

    if response.get("Items"):
        raise ValueError("Email is already registered")

    user_id = f"USR-{uuid4().hex[:12].upper()}"
    centre_id = None

    if role == "collection_centre":
        centre_id = f"CENTRE-{uuid4().hex[:12].upper()}"
    user = {
        "user_id": user_id,
        "name": name,
        "email": email,
        "password_hash": hash_password(password),
        "role": role,
        "created_at": datetime.now(timezone.utc).isoformat(),
        "is_active": True,
    }
    if role in ["shelter", "collection_centre"]:
        user["organization"] = organization.strip()

    if role == "collection_centre":
        user["centre_id"] = centre_id

    if role == "collection_centre":
        centres_table.put_item(
            Item={
                "centre_id": centre_id,
                "organization": organization.strip(),
                "owner_id": user_id,
                "created_at": user["created_at"],
            }
        )

    users_table.put_item(Item=user)

    return {
        "user_id": user_id,
        "name": name,
        "email": email,
        "role": role,
    }


def login_user(email: str, password: str):
    email = email.strip().lower()

    response = users_table.scan(
        FilterExpression="#email = :email",
        ExpressionAttributeNames={"#email": "email"},
        ExpressionAttributeValues={":email": email},
    )

    items = response.get("Items", [])

    if not items:
        raise ValueError("Invalid email or password")

    user = items[0]

    if not user.get("is_active", True):
        raise ValueError("Account is disabled")

    password_hash = user.get("password_hash")

    if not password_hash or not verify_password(password, password_hash):
        raise ValueError("Invalid email or password")

    token = create_access_token(
        user_id=user["user_id"],
        role=user["role"],
    )

    return {
        "access_token": token,
        "token_type": "bearer",
        "user": {
            "user_id": user["user_id"],
            "name": user["name"],
            "email": user["email"],
            "role": user["role"],
        },
    }
