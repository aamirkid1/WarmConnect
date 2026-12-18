
from datetime import datetime, timezone
from uuid import uuid4
from getpass import getpass

from backend.database.db_client import dynamodb
from backend.auth.password_utils import hash_password


users_table = dynamodb.Table("Users")


def find_user_by_email(email):
    response = users_table.scan(
        FilterExpression="#email = :email",
        ExpressionAttributeNames={
            "#email": "email",
        },
        ExpressionAttributeValues={
            ":email": email,
        },
    )

    return response.get("Items", [])


def create_admin():
    print("\n=== WARMCONNECT ADMIN ACCOUNT CREATION ===\n")

    name = input("Admin name: ").strip()
    email = input("Admin email: ").strip().lower()

    if not name or not email:
        print("Name and email are required.")
        return

    if "@" not in email:
        print("Please enter a valid email.")
        return

    existing_users = find_user_by_email(email)

    if existing_users:
        print("This email is already registered.")
        print("No account was modified.")
        return

    password = getpass("Enter admin password: ")
    confirm_password = getpass("Confirm admin password: ")

    if len(password) < 8:
        print("Password must contain at least 8 characters.")
        return

    if password != confirm_password:
        print("Passwords do not match.")
        return

    admin_id = f"USR-{uuid4().hex[:12].upper()}"

    admin_user = {
        "user_id": admin_id,
        "name": name,
        "email": email,
        "password_hash": hash_password(password),
        "role": "admin",
        "created_at": datetime.now(timezone.utc).isoformat(),
        "is_active": True,
    }

    users_table.put_item(
        Item=admin_user,
        ConditionExpression="attribute_not_exists(user_id)",
    )

    print("\nAdmin account created successfully!")
    print(f"Admin ID: {admin_id}")
    print(f"Email: {email}")
    print("Role: admin")
    print("\nYou can now log in through the WarmConnect login page.")


if __name__ == "__main__":
    try:
        create_admin()
    except Exception as error:
        print(f"\nAdmin creation failed: {error}")
