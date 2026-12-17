
from datetime import datetime, timezone
from uuid import uuid4

from backend.database.db_client import dynamodb
from backend.auth.password_utils import hash_password, verify_password
from backend.auth.token_utils import create_access_token


users_table = dynamodb.Table("Users")

ALLOWED_ROLES = {
    "reporter",
    "shelter",
    "collection_centre",
    "volunteer",
}


def register_user(name: str, email: str, password: str, role: str):
    print("[AUTH] Registration started", flush=True)

    name = name.strip()
    email = email.strip().lower()
    role = role.strip().lower()

    if not name or not email:
        raise ValueError("Name and email are required")

    if "@" not in email:
        raise ValueError("Invalid email address")

    if role not in ALLOWED_ROLES:
        raise ValueError("Invalid registration role")

    if len(password) < 8:
        raise ValueError("Password must contain at least 8 characters")

    print("[AUTH] Checking duplicate email in DynamoDB", flush=True)

    result = users_table.scan(
        FilterExpression="#email = :email",
        ExpressionAttributeNames={"#email": "email"},
        ExpressionAttributeValues={":email": email},
    )

    if result.get("Items"):
        raise ValueError("Email is already registered")

    user_id = f"USR-{uuid4().hex[:12].upper()}"

    password_hash = hash_password(password)

    user = {
        "user_id": user_id,
        "name": name,
        "email": email,
        "password_hash": password_hash,
        "role": role,
        "created_at": datetime.now(timezone.utc).isoformat(),
        "is_active": True,
    }

    users_table.put_item(Item=user)

    print("[AUTH] Registration completed", flush=True)

    return {
        "user_id": user_id,
        "name": name,
        "email": email,
        "role": role,
    }


def login_user(email: str, password: str):
    print("[AUTH] Login started", flush=True)

    email = email.strip().lower()

    if not email or not password:
        raise ValueError("Email and password are required")

    result = users_table.scan(
        FilterExpression="#email = :email",
        ExpressionAttributeNames={"#email": "email"},
        ExpressionAttributeValues={":email": email},
    )

    items = result.get("Items", [])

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

    print("[AUTH] Login successful", flush=True)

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
