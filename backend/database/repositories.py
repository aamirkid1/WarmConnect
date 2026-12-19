
from datetime import datetime, timezone
from decimal import Decimal

from botocore.exceptions import ClientError
from boto3.dynamodb.types import TypeSerializer

from backend.database.db_client import dynamodb


# DynamoDB tables
users_table = dynamodb.Table("Users")
reports_table = dynamodb.Table("AssistanceReports")
requests_table = dynamodb.Table("ShelterRequests")
centres_table = dynamodb.Table("CollectionCentres")
inventory_table = dynamodb.Table("Inventory")
allocations_table = dynamodb.Table("Allocations")
deliveries_table = dynamodb.Table("Deliveries")

serializer = TypeSerializer()

def serialize_item(item):
    return {
        key: serializer.serialize(value)
        for key, value in item.items()
    }

def serialize_values(values):
    return {
        key: serializer.serialize(value)
        for key, value in values.items()
    }

def timestamp():
    return datetime.now(timezone.utc).isoformat()


# --------------------------------------------------
# USERS
# --------------------------------------------------

def get_user(user_id):
    response = users_table.get_item(
        Key={"user_id": user_id}
    )
    return response.get("Item")


def get_user_role(user_id):
    user = get_user(user_id)

    if not user:
        return None

    return user.get("role")


# --------------------------------------------------
# ASSISTANCE REPORTS
# --------------------------------------------------

def create_assistance_report(report):
    report["created_at"] = timestamp()
    report["status"] = report.get("status", "Pending")

    reports_table.put_item(
        Item=report,
        ConditionExpression="attribute_not_exists(report_id)"
    )

    return report


def get_assistance_report(report_id):
    response = reports_table.get_item(
        Key={"report_id": report_id}
    )
    return response.get("Item")


def list_reports_by_reporter(reporter_id):
    response = reports_table.query(
        IndexName="ReporterReportsIndex",
        KeyConditionExpression="reporter_id = :rid",
        ExpressionAttributeValues={
            ":rid": reporter_id
        },
        ScanIndexForward=False
    )

    return response.get("Items", [])


def update_report_status(report_id, status):
    reports_table.update_item(
        Key={"report_id": report_id},
        UpdateExpression="SET #status = :status",
        ExpressionAttributeNames={
            "#status": "status"
        },
        ExpressionAttributeValues={
            ":status": status
        },
        ConditionExpression="attribute_exists(report_id)"
    )


# --------------------------------------------------
# SHELTER REQUESTS
# --------------------------------------------------

def create_shelter_request(request):
    request["created_at"] = timestamp()
    request["status"] = request.get("status", "Pending")

    requests_table.put_item(
        Item=request,
        ConditionExpression="attribute_not_exists(request_id)"
    )

    return request


def get_shelter_request(request_id):
    response = requests_table.get_item(
        Key={"request_id": request_id}
    )
    return response.get("Item")


def list_requests_by_shelter(shelter_id):
    response = requests_table.query(
        IndexName="ShelterRequestsIndex",
        KeyConditionExpression="shelter_id = :sid",
        ExpressionAttributeValues={
            ":sid": shelter_id
        },
        ScanIndexForward=False
    )

    return response.get("Items", [])


def update_request_status(request_id, status):
    requests_table.update_item(
        Key={"request_id": request_id},
        UpdateExpression="SET #status = :status",
        ExpressionAttributeNames={
            "#status": "status"
        },
        ExpressionAttributeValues={
            ":status": status
        },
        ConditionExpression="attribute_exists(request_id)"
    )


# --------------------------------------------------
# COLLECTION CENTRES
# --------------------------------------------------

def get_collection_centre(centre_id):
    response = centres_table.get_item(
        Key={"centre_id": centre_id}
    )
    return response.get("Item")


# --------------------------------------------------
# INVENTORY
# --------------------------------------------------

def get_inventory_item(inventory_id):
    response = inventory_table.get_item(
        Key={"inventory_id": inventory_id}
    )
    return response.get("Item")


def list_inventory_by_centre(centre_id):
    response = inventory_table.query(
        IndexName="CentreInventoryIndex",
        KeyConditionExpression="centre_id = :cid",
        ExpressionAttributeValues={
            ":cid": centre_id
        }
    )

    return response.get("Items", [])


def reserve_inventory(inventory_id, quantity):
    """
    Atomically reserve available stock.

    Prevents reservation if available stock is insufficient.
    """

    if quantity <= 0:
        raise ValueError("Quantity must be greater than zero")

    try:
        response = inventory_table.update_item(
            Key={"inventory_id": inventory_id},

            UpdateExpression=(
                "SET available_quantity = available_quantity - :qty, "
                "reserved_quantity = reserved_quantity + :qty"
            ),

            ConditionExpression=(
                "available_quantity >= :qty"
            ),

            ExpressionAttributeValues={
                ":qty": Decimal(str(quantity))
            },

            ReturnValues="ALL_NEW"
        )

        return response["Attributes"]

    except ClientError as error:
        code = error.response["Error"]["Code"]

        if code == "ConditionalCheckFailedException":
            raise ValueError(
                "Insufficient available inventory"
            ) from error

        raise


# --------------------------------------------------
# ALLOCATIONS
# --------------------------------------------------

def get_allocation(allocation_id):
    response = allocations_table.get_item(
        Key={"allocation_id": allocation_id}
    )
    return response.get("Item")


def list_allocations_by_request(request_id):
    response = allocations_table.query(
        IndexName="RequestAllocationsIndex",
        KeyConditionExpression="request_id = :rid",
        ExpressionAttributeValues={
            ":rid": request_id
        },
        ScanIndexForward=False
    )

    return response.get("Items", [])


# --------------------------------------------------
# DELIVERIES
# --------------------------------------------------

def get_delivery(delivery_id):
    response = deliveries_table.get_item(
        Key={"delivery_id": delivery_id}
    )
    return response.get("Item")


def list_deliveries_by_volunteer(volunteer_id):
    response = deliveries_table.query(
        IndexName="VolunteerDeliveriesIndex",
        KeyConditionExpression="volunteer_id = :vid",
        ExpressionAttributeValues={
            ":vid": volunteer_id
        },
        ScanIndexForward=False
    )

    return response.get("Items", [])

def list_available_deliveries():
    response = deliveries_table.scan(
        FilterExpression="#status = :available",
        ExpressionAttributeNames={
            "#status": "status"
        },
        ExpressionAttributeValues={
            ":available": "available"
        }
    )

    return response.get("Items", [])


def claim_delivery(delivery_id, volunteer_id):
    try:
        response = deliveries_table.update_item(
            Key={"delivery_id": delivery_id},
            UpdateExpression=(
                "SET volunteer_id = :vid, "
                "#status = :claimed, "
                "claimed_at = :now, "
                "updated_at = :now"
            ),
            ConditionExpression=(
                "#status = :available AND "
                "(attribute_not_exists(volunteer_id) "
                "OR volunteer_id = :empty)"
            ),
            ExpressionAttributeNames={
                "#status": "status"
            },
            ExpressionAttributeValues={
                ":vid": volunteer_id,
                ":claimed": "claimed",
                ":available": "available",
                ":empty": "",
                ":now": timestamp()
            },
            ReturnValues="ALL_NEW"
        )

        return response["Attributes"]

    except ClientError as error:
        if error.response["Error"]["Code"] == "ConditionalCheckFailedException":
            raise ValueError(
                "This delivery is no longer available"
            ) from error

        raise

'''
def update_delivery_status(
    delivery_id,
    volunteer_id,
    current_status,
    new_status
):
    try:
        response = deliveries_table.update_item(
            Key={"delivery_id": delivery_id},
            UpdateExpression=(
                "SET #status = :new_status, "
                "updated_at = :now"
            ),
            ConditionExpression=(
                "volunteer_id = :vid AND #status = :current_status"
            ),
            ExpressionAttributeNames={
                "#status": "status"
            },
            ExpressionAttributeValues={
                ":vid": volunteer_id,
                ":current_status": current_status,
                ":new_status": new_status,
                ":now": timestamp()
            },
            ReturnValues="ALL_NEW"
        )

        return response["Attributes"]

    except ClientError as error:
        if error.response["Error"]["Code"] == "ConditionalCheckFailedException":
            raise ValueError(
                "Delivery ownership or status has changed"
            ) from error

        raise
        '''
def update_delivery_status(
    delivery_id,
    volunteer_id,
    current_status,
    new_status,
):
    """Atomically update a delivery and its linked allocation."""
    delivery = get_delivery(delivery_id)
    if not delivery:
        raise ValueError("Delivery not found")

    if delivery.get("volunteer_id") != volunteer_id:
        raise ValueError("This delivery is not assigned to you")

    if delivery.get("status") != current_status:
        raise ValueError(
            f"Delivery must be '{current_status}' before it can be "
            f"marked '{new_status}'"
        )

    allocation_id = delivery.get("allocation_id")
    if not allocation_id:
        raise ValueError("Delivery is not linked to an allocation")

    allocation = get_allocation(allocation_id)
    if not allocation:
        raise ValueError("Linked allocation not found")

    allocation_current_status = allocation.get("status")
    if not allocation_current_status:
        raise ValueError("Linked allocation has no status")

    now = timestamp()

    # The resource-associated client converts plain Python values to
    # DynamoDB AttributeValues. Do not pass pre-typed {"S": ...} values.
    try:
        dynamodb.meta.client.transact_write_items(
            TransactItems=[
                {
                    "Update": {
                        "TableName": "Deliveries",
                        "Key": {"delivery_id": delivery_id},
                        "UpdateExpression": (
                            "SET #status = :new_status, updated_at = :now"
                        ),
                        "ConditionExpression": (
                            "volunteer_id = :vid AND #status = :current_status"
                        ),
                        "ExpressionAttributeNames": {"#status": "status"},
                        "ExpressionAttributeValues": {
                            ":vid": volunteer_id,
                            ":current_status": current_status,
                            ":new_status": new_status,
                            ":now": now,
                        },
                    }
                },
                {
                    "Update": {
                        "TableName": "Allocations",
                        "Key": {"allocation_id": allocation_id},
                        "UpdateExpression": "SET #status = :new_status",
                        "ConditionExpression": (
                            "#status = :allocation_current_status"
                        ),
                        "ExpressionAttributeNames": {"#status": "status"},
                        "ExpressionAttributeValues": {
                            ":allocation_current_status": allocation_current_status,
                            ":new_status": new_status,
                        },
                    }
                },
            ]
        )
        return get_delivery(delivery_id)

    except ClientError as error:
        code = error.response["Error"]["Code"]
        if code in (
            "TransactionCanceledException",
            "ConditionalCheckFailedException",
        ):
            raise ValueError(
                "Delivery or allocation status has changed"
            ) from error
        raise


def release_delivery(delivery_id, volunteer_id):
    try:
        response = deliveries_table.update_item(
            Key={"delivery_id": delivery_id},
            UpdateExpression=(
                "SET #status = :available, "
                "updated_at = :now "
                "REMOVE volunteer_id, claimed_at"
            ),
            ConditionExpression=(
                "volunteer_id = :vid AND #status = :claimed"
            ),
            ExpressionAttributeNames={
                "#status": "status"
            },
            ExpressionAttributeValues={
                ":vid": volunteer_id,
                ":claimed": "claimed",
                ":available": "available",
                ":now": timestamp()
            },
            ReturnValues="ALL_NEW"
        )

        return response["Attributes"]

    except ClientError as error:
        if error.response["Error"]["Code"] == "ConditionalCheckFailedException":
            raise ValueError(
                "Delivery ownership or status has changed"
            ) from error

        raise