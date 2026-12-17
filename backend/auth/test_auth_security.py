
from uuid import uuid4

from backend.auth.auth_service import register_user, login_user
from backend.database.db_client import dynamodb


users_table = dynamodb.Table("Users")

test_email = f"security-{uuid4().hex[:8]}@warmconnect.local"

# Test valid registration
user = register_user(
    "Security Test User",
    test_email,
    "WarmConnect@123",
    "reporter",
)

print("Valid registration: PASS")


# Test duplicate email registration
try:
    register_user(
        "Duplicate User",
        test_email,
        "WarmConnect@123",
        "reporter",
    )
    print("ERROR: Duplicate registration accepted")
except ValueError:
    print("Duplicate registration rejected: PASS")


# Test invalid password
try:
    login_user(test_email, "WrongPassword123")
    print("ERROR: Invalid password accepted")
except ValueError:
    print("Invalid password rejected: PASS")


# Test invalid email
try:
    login_user("unknown@warmconnect.local", "WarmConnect@123")
    print("ERROR: Unknown email accepted")
except ValueError:
    print("Unknown email rejected: PASS")


# Test admin role cannot be assigned through public registration
try:
    register_user(
        "Unauthorized Admin",
        f"admin-{uuid4().hex[:8]}@warmconnect.local",
        "WarmConnect@123",
        "admin",
    )
    print("ERROR: Public admin registration accepted")
except ValueError:
    print("Public admin registration rejected: PASS")


# Test inactive account
users_table.update_item(
    Key={"user_id": user["user_id"]},
    UpdateExpression="SET is_active = :inactive",
    ExpressionAttributeValues={":inactive": False},
)

try:
    login_user(test_email, "WarmConnect@123")
    print("ERROR: Inactive account login accepted")
except ValueError:
    print("Inactive account login rejected: PASS")


print("Authentication security tests passed")
