
from datetime import datetime, timezone
from uuid import uuid4
from botocore.exceptions import ClientError
from boto3.dynamodb.conditions import Key
from backend.database.db_client import dynamodb
from backend.auth.password_utils import hash_password
from backend.database.operations.allocation_service import create_allocation

DEMO_PASSWORD = "WarmConnectDemo2026!"
TEST_VOLUNTEER_ID = "USR-VOLUNTEER-001"

usersTable = dynamodb.Table("Users")
reportsTable = dynamodb.Table("AssistanceReports")
requestsTable = dynamodb.Table("ShelterRequests")
centresTable = dynamodb.Table("CollectionCentres")
inventoryTable = dynamodb.Table("Inventory")
allocationsTable = dynamodb.Table("Allocations")
deliveriesTable = dynamodb.Table("Deliveries")

def timestamp():
    return datetime.now(timezone.utc).isoformat()

def getOrCreateUser(name, email, role):
    email = email.lower()

    response = usersTable.scan(
        FilterExpression="#email = :email",
        ExpressionAttributeNames={"#email": "email"},
        ExpressionAttributeValues={":email": email}
    )

    if response.get("Items"):
        user = response["Items"][0]
        if user.get("role") != role:
            raise ValueError(f"Existing account has unexpected role: {email}")
        print(f"User exists: {email}")
        return user["user_id"]

    userId = f"USR-{uuid4().hex[:12].upper()}"

    user = {
        "user_id": userId,
        "name": name,
        "email": email,
        "password_hash": hash_password(DEMO_PASSWORD),
        "role": role,
        "created_at": timestamp(),
        "is_active": True
    }

    putIfMissing(usersTable, user, "user_id")
    print(f"Created user: {email}")

    return userId

def putIfMissing(table, record, keyName):
    try:
        table.put_item(
            Item=record,
            ConditionExpression="attribute_not_exists(#pk)",
            ExpressionAttributeNames={"#pk": keyName}
        )
        print(f"Inserted: {record[keyName]}")
        return True
    except ClientError as error:
        if error.response["Error"]["Code"] == "ConditionalCheckFailedException":
            print(f"Already exists, skipped: {record[keyName]}")
            return False
        raise

def getAllocationId(requestId, inventoryId, centreId, quantity):
    response = allocationsTable.query(
        IndexName="RequestAllocationsIndex",
        KeyConditionExpression=Key("request_id").eq(requestId)
    )

    existing = response.get("Items", [])
    if existing:
        allocation = existing[0]
        print(f"Allocation already exists: {allocation['allocation_id']}")
        return allocation["allocation_id"]

    result = create_allocation(
        request_id=requestId,
        inventory_id=inventoryId,
        centre_id=centreId,
        quantity=quantity
    )

    allocationId = result["allocation_id"]
    print(f"Created allocation: {allocationId}")
    return allocationId

def main():
    print("\n=== WARMCONNECT RICH DEMO SEED ===\n")

    # 1. Users
    reporterId = getOrCreateUser(
        "Demo Reporter",
        "rich.reporter@warmconnect.demo",
        "reporter"
    )

    shelter1Id = getOrCreateUser(
        "Demo Shelter One",
        "rich.shelter1@warmconnect.demo",
        "shelter"
    )

    shelter2Id = getOrCreateUser(
        "Demo Shelter Two",
        "rich.shelter2@warmconnect.demo",
        "shelter"
    )

    centre1ManagerId = getOrCreateUser(
        "Demo Centre Manager One",
        "rich.centre1@warmconnect.demo",
        "collection_centre"
    )

    centre2ManagerId = getOrCreateUser(
        "Demo Centre Manager Two",
        "rich.centre2@warmconnect.demo",
        "collection_centre"
    )

    volunteer1Id = getOrCreateUser(
        "Demo Volunteer One",
        "rich.volunteer1@warmconnect.demo",
        "volunteer"
    )

    volunteer2Id = getOrCreateUser(
        "Demo Volunteer Two",
        "rich.volunteer2@warmconnect.demo",
        "volunteer"
    )

    # Ensure the test volunteer account exists
    testVolunteer = usersTable.get_item(
        Key={"user_id": TEST_VOLUNTEER_ID}
    ).get("Item")

    if not testVolunteer:
        testVolunteer = {
            "user_id": TEST_VOLUNTEER_ID,
            "name": "Test Volunteer",
            "email": "test.volunteer001@warmconnect.demo",
            "password_hash": hash_password(DEMO_PASSWORD),
            "role": "volunteer",
            "created_at": timestamp(),
            "is_active": True
        }

        putIfMissing(usersTable, testVolunteer, "user_id")

    elif testVolunteer.get("role") != "volunteer":
        raise ValueError(
            "Existing test volunteer account has an unexpected role."
        )

    print("Test volunteer account verified.")

    # 2. Collection centres
    centres = [
        {
            "centre_id": "CTR-RICH-001",
            "name": "South Delhi Relief Centre",
            "location": "Okhla, New Delhi",
            "manager_id": centre1ManagerId,
            "status": "active"
        },
        {
            "centre_id": "CTR-RICH-002",
            "name": "Jamia Winter Relief Centre",
            "location": "Jamia Nagar, New Delhi",
            "manager_id": centre2ManagerId,
            "status": "active"
        }
    ]

    for centre in centres:
        putIfMissing(centresTable, centre, "centre_id")

    # 3. Assistance reports
    reports = [
        {
            "report_id": "REP-RICH-001",
            "reporter_id": reporterId,
            "created_at": timestamp(),
            "need_type": "blankets",
            "people_count": 18,
            "location": "Batla House, New Delhi",
            "urgency": "urgent",
            "reason": "Families require additional bedding during cold nights.",
            "status": "verified"
        },
        {
            "report_id": "REP-RICH-002",
            "reporter_id": reporterId,
            "created_at": timestamp(),
            "need_type": "winter_jackets",
            "people_count": 12,
            "location": "Okhla Phase II, New Delhi",
            "urgency": "high",
            "reason": "Children need warm winter clothing.",
            "status": "pending"
        },
        {
            "report_id": "REP-RICH-003",
            "reporter_id": reporterId,
            "created_at": timestamp(),
            "need_type": "sleeping_bags",
            "people_count": 9,
            "location": "Jamia Nagar, New Delhi",
            "urgency": "normal",
            "reason": "Outdoor residents need additional sleeping supplies.",
            "status": "verified"
        },
        {
            "report_id": "REP-RICH-004",
            "reporter_id": reporterId,
            "created_at": timestamp(),
            "need_type": "thermal_clothing",
            "people_count": 15,
            "location": "Shaheen Bagh, New Delhi",
            "urgency": "high",
            "reason": "Residents require thermal clothing and winter essentials.",
            "status": "pending"
        }
    ]

    for report in reports:
        putIfMissing(reportsTable, report, "report_id")

    # 4. Shelter requests
    requestData = [
        ("REQ-RICH-001", shelter1Id, "Blankets", 15, "urgent",
         "Additional bedding required.", "Jamia Nagar, New Delhi"),
        ("REQ-RICH-002", shelter1Id, "Thermal Socks", 12, "normal",
         "Thermal socks for residents.", "Jamia Nagar, New Delhi"),
        ("REQ-RICH-003", shelter1Id, "Winter Jackets", 18, "high",
         "Warm jackets required for children.", "Batla House, New Delhi"),
        ("REQ-RICH-004", shelter2Id, "Sleeping Bags", 15, "urgent",
         "Sleeping bags required for overnight shelter.", "Okhla, New Delhi"),
        ("REQ-RICH-005", shelter2Id, "Gloves", 10, "normal",
         "Warm gloves for residents.", "Shaheen Bagh, New Delhi"),
        ("REQ-RICH-006", shelter2Id, "Hygiene Kits", 14, "high",
         "Essential hygiene supplies required.", "Okhla, New Delhi")
    ]

    requests = []

    for requestId, shelterId, itemName, quantity, urgency, reason, location in requestData:
        request = {
            "request_id": requestId,
            "shelter_id": shelterId,
            "created_at": timestamp(),
            "item_name": itemName,
            "quantity": quantity,
            "allocated_quantity": 0,
            "delivered_quantity": 0,
            "urgency": urgency,
            "reason": reason,
            "location": location,
            "status": "pending"
        }

        putIfMissing(requestsTable, request, "request_id")
        requests.append(request)

    # 5. Inventory
    inventoryData = [
        ("INV-RICH-001", "CTR-RICH-001", "Blankets", 40),
        ("INV-RICH-002", "CTR-RICH-001", "Thermal Socks", 35),
        ("INV-RICH-003", "CTR-RICH-001", "Winter Jackets", 45),
        ("INV-RICH-004", "CTR-RICH-002", "Sleeping Bags", 30),
        ("INV-RICH-005", "CTR-RICH-002", "Gloves", 35),
        ("INV-RICH-006", "CTR-RICH-002", "Hygiene Kits", 40)
    ]

    for inventoryId, centreId, itemName, quantity in inventoryData:
        inventory = {
            "inventory_id": inventoryId,
            "centre_id": centreId,
            "item_name": itemName,
            "total_quantity": quantity,
            "available_quantity": quantity,
            "reserved_quantity": 0,
            "condition": "new"
        }

        putIfMissing(inventoryTable, inventory, "inventory_id")

    # 6. Allocations
    allocationData = [
        ("REQ-RICH-001", "INV-RICH-001", "CTR-RICH-001", 10),
        ("REQ-RICH-002", "INV-RICH-002", "CTR-RICH-001", 8),
        ("REQ-RICH-003", "INV-RICH-003", "CTR-RICH-001", 12),
        ("REQ-RICH-004", "INV-RICH-004", "CTR-RICH-002", 10),
        ("REQ-RICH-005", "INV-RICH-005", "CTR-RICH-002", 8),
        ("REQ-RICH-006", "INV-RICH-006", "CTR-RICH-002", 12)
    ]

    allocationIds = []

    for requestId, inventoryId, centreId, quantity in allocationData:
        allocationId = getAllocationId(
            requestId, inventoryId, centreId, quantity
        )
        allocationIds.append(allocationId)

    # 7. Deliveries
    deliveryData = [
        ("DLV-RICH-001", None, "available"),
        ("DLV-RICH-002", None, "available"),
        ("DLV-RICH-003", TEST_VOLUNTEER_ID, "claimed"),
        ("DLV-RICH-004", volunteer1Id, "picked_up"),
        ("DLV-RICH-005", volunteer2Id, "in_transit"),
        ("DLV-RICH-006", volunteer1Id, "delivered")
    ]

    for index, (deliveryId, volunteerId, status) in enumerate(deliveryData):
        requestId, inventoryId, centreId, quantity = allocationData[index]
        request = requests[index]

        delivery = {
            "delivery_id": deliveryId,
            "created_at": timestamp(),
            "allocation_id": allocationIds[index],
            "request_id": requestId,
            "centre_id": centreId,
            "shelter_id": request["shelter_id"],
            "item_name": request["item_name"],
            "quantity": quantity,
            "status": status
        }

        if volunteerId:
            delivery["volunteer_id"] = volunteerId

        if status in ("claimed", "picked_up", "in_transit", "delivered"):
            delivery["claimed_at"] = timestamp()

        if status in ("picked_up", "in_transit", "delivered"):
            delivery["picked_up_at"] = timestamp()

        if status == "in_transit":
            delivery["in_transit_at"] = timestamp()

        if status == "delivered":
            delivery["delivered_at"] = timestamp()

        putIfMissing(deliveriesTable, delivery, "delivery_id")

        if status == "delivered":
            requestsTable.update_item(
                Key={"request_id": requestId},
                UpdateExpression="SET delivered_quantity = :quantity",
                ExpressionAttributeValues={":quantity": quantity}
            )

    print("\n=== SEED COMPLETE ===")
    print("Users: 7 demo accounts")
    print("Assistance reports: 4")
    print("Shelter requests: 6")
    print("Collection centres: 2")
    print("Inventory records: 6")
    print("Allocations: 6")
    print("Deliveries: 6")
    print("\nExisting records were preserved.")
    print("Demo account password:", DEMO_PASSWORD)

if __name__ == "__main__":
    main()