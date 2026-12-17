
from backend.auth.auth_service import login_user
from backend.auth.protected import protect_endpoint


login_result = login_user(
    "test.volunteer@warmconnect.local",
    "WarmConnect@123",
)

token = login_result["access_token"]

headers = {
    "Authorization": f"Bearer {token}"
}

# Valid authenticated request
user = protect_endpoint(headers)

print("Authenticated user:", user["user_id"])
print("Authenticated role:", user["role"])

# Role-protected request
user = protect_endpoint(
    headers,
    allowed_roles=["volunteer"],
)

print("Volunteer endpoint access: PASS")

# Missing token
try:
    protect_endpoint({})
    print("ERROR: Missing token accepted")
except PermissionError:
    print("Missing token rejected: PASS")

# Wrong role
try:
    protect_endpoint(
        headers,
        allowed_roles=["admin"],
    )
    print("ERROR: Unauthorized role accepted")
except PermissionError:
    print("Wrong role rejected: PASS")

print("Protected endpoint tests passed")
