
from backend.auth.auth_service import login_user
from backend.auth.authorization import require_role


token = login_user(
    "test.volunteer@warmconnect.local",
    "WarmConnect@123"
)["access_token"]

# Test allowed role
user = require_role(token, ["volunteer"])
print("Volunteer access:", user["role"])

# Test denied role
try:
    require_role(token, ["admin"])
    print("ERROR: Admin access was incorrectly granted")
except PermissionError:
    print("Admin access correctly denied")

print("RBAC test passed")
