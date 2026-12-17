
import boto3
from botocore.exceptions import ClientError
from datetime import datetime, timezone

DYNAMODB_ENDPOINT = "http://localhost:8000"

dynamodb = boto3.resource(
    "dynamodb",
    endpoint_url=DYNAMODB_ENDPOINT,
    region_name="ap-south-1",
    aws_access_key_id="local",
    aws_secret_access_key="local",
)

def timestamp():
    return datetime.now(timezone.utc).isoformat()


def seed_table(table_name, records):
    table = dynamodb.Table(table_name)

    for record in records:
        try:
            table.put_item(
                Item=record,
                ConditionExpression="attribute_not_exists(#pk)",
                ExpressionAttributeNames={
                    "#pk": list(table.key_schema)[0]["AttributeName"]
                },
            )
            print(f"Inserted into {table_name}: {record}")

        except ClientError as error:
            if error.response["Error"]["Code"] == "ConditionalCheckFailedException":
                print(f"Skipped existing record in {table_name}")
            else:
                raise


def seed_users():
    seed_table("Users", [
        {
            "user_id": "USR-ADMIN-001",
            "name": "WarmConnect Admin",
            "email": "admin@warmconnect.demo",
            "role": "admin",
            "status": "active",
        },
        {
            "user_id": "USR-REPORTER-001",
            "name": "Demo Reporter",
            "email": "reporter@warmconnect.demo",
            "role": "reporter",
            "status": "active",
        },
        {
            "user_id": "USR-SHELTER-001",
            "name": "Demo Shelter",
            "email": "shelter@warmconnect.demo",
            "role": "shelter",
            "status": "active",
        },
        {
            "user_id": "USR-CENTRE-001",
            "name": "Demo Collection Centre",
            "email": "centre@warmconnect.demo",
            "role": "collection_centre",
            "status": "active",
        },
        {
            "user_id": "USR-VOLUNTEER-001",
            "name": "Demo Volunteer",
            "email": "volunteer@warmconnect.demo",
            "role": "volunteer",
            "status": "active",
        },
    ])


def seed_reports():
    seed_table("AssistanceReports", [
        {
            "report_id": "REP-1001",
            "reporter_id": "USR-REPORTER-001",
            "created_at": timestamp(),
            "need_type": "blankets",
            "people_count": 12,
            "location": "Jamia Nagar, New Delhi",
            "urgency": "urgent",
            "reason": "Insufficient warm bedding during cold weather",
            "status": "verified",
        },
        {
            "report_id": "REP-1002",
            "reporter_id": "USR-REPORTER-001",
            "created_at": timestamp(),
            "need_type": "winter_jackets",
            "people_count": 8,
            "location": "Okhla, New Delhi",
            "urgency": "normal",
            "reason": "Winter clothing shortage",
            "status": "pending",
        },
    ])


def seed_shelter_requests():
    seed_table("ShelterRequests", [
        {
            "request_id": "REQ-2001",
            "shelter_id": "USR-SHELTER-001",
            "created_at": timestamp(),
            "item_name": "Blankets",
            "quantity": 50,
            "allocated_quantity": 20,
            "delivered_quantity": 0,
            "urgency": "urgent",
            "reason": "Insufficient winter bedding",
            "status": "partially_allocated",
            "location": "Jamia Nagar, New Delhi",
        },
        {
            "request_id": "REQ-2002",
            "shelter_id": "USR-SHELTER-001",
            "created_at": timestamp(),
            "item_name": "Winter Jackets",
            "quantity": 25,
            "allocated_quantity": 0,
            "delivered_quantity": 0,
            "urgency": "normal",
            "reason": "Winter clothing requirement",
            "status": "pending",
            "location": "Jamia Nagar, New Delhi",
        },
    ])


def seed_collection_centres():
    seed_table("CollectionCentres", [
        {
            "centre_id": "CTR-3001",
            "name": "WarmConnect Central Collection Centre",
            "location": "Okhla, New Delhi",
            "manager_id": "USR-CENTRE-001",
            "status": "active",
        },
    ])


def seed_inventory():
    seed_table("Inventory", [
        {
            "inventory_id": "INV-4001",
            "centre_id": "CTR-3001",
            "item_name": "Blankets",
            "total_quantity": 100,
            "reserved_quantity": 20,
            "available_quantity": 80,
            "condition": "new",
        },
        {
            "inventory_id": "INV-4002",
            "centre_id": "CTR-3001",
            "item_name": "Winter Jackets",
            "total_quantity": 30,
            "reserved_quantity": 0,
            "available_quantity": 30,
            "condition": "new",
        },
    ])


def seed_allocations():
    seed_table("Allocations", [
        {
            "allocation_id": "ALC-5001",
            "request_id": "REQ-2001",
            "created_at": timestamp(),
            "centre_id": "CTR-3001",
            "inventory_id": "INV-4001",
            "item_name": "Blankets",
            "quantity": 20,
            "status": "approved",
            "urgency": "urgent",
        },
    ])


def seed_deliveries():
    seed_table("Deliveries", [
        {
            "delivery_id": "DLV-6001",
            "volunteer_id": "USR-VOLUNTEER-001",
            "created_at": timestamp(),
            "allocation_id": "ALC-5001",
            "request_id": "REQ-2001",
            "centre_id": "CTR-3001",
            "shelter_id": "USR-SHELTER-001",
            "item_name": "Blankets",
            "quantity": 20,
            "status": "claimed",
        },
    ])


def main():
    print("Seeding WarmConnect database...")

    seed_users()
    seed_reports()
    seed_shelter_requests()
    seed_collection_centres()
    seed_inventory()
    seed_allocations()
    seed_deliveries()

    print("\nWarmConnect demo data seeding completed!")


if __name__ == "__main__":
    main()
