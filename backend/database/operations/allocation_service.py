
from datetime import datetime, timezone
from decimal import Decimal
from uuid import uuid4

import boto3
from botocore.exceptions import ClientError

from backend.database.db_client import dynamodb


# DynamoDB tables
inventory_table = dynamodb.Table("Inventory")
requests_table = dynamodb.Table("ShelterRequests")


# Independent client for DynamoDB transactions
transaction_client = boto3.client(
    "dynamodb",
    endpoint_url="http://localhost:8000",
    region_name="ap-south-1",
    aws_access_key_id="local",
    aws_secret_access_key="local",
)


def create_allocation(request_id, inventory_id, centre_id, quantity):
    requested_allocation_quantity = Decimal(str(quantity))

    # --------------------------------------------------
    # 1. Validate requested allocation quantity
    # --------------------------------------------------

    if (
        requested_allocation_quantity <= 0
        or requested_allocation_quantity
        != requested_allocation_quantity.to_integral_value()
    ):
        raise ValueError(
            "Quantity must be a whole number greater than zero"
        )

    # --------------------------------------------------
    # 2. Read current inventory
    # --------------------------------------------------

    inventory = inventory_table.get_item(
        Key={"inventory_id": inventory_id},
        ConsistentRead=True,
    ).get("Item")

    if not inventory:
        raise ValueError("Inventory item not found")

    if inventory["centre_id"] != centre_id:
        raise ValueError("Inventory does not belong to this centre")

    total_quantity = Decimal(str(inventory["total_quantity"]))
    reserved_before = Decimal(str(inventory["reserved_quantity"]))

    # Calculate available inventory from total and reserved stock
    available_inventory = max(
        Decimal("0"),
        total_quantity - reserved_before,
    )

    # Keep the current available quantity for concurrency protection
    available_before = Decimal(
        str(inventory["available_quantity"])
    )

    # --------------------------------------------------
    # 3. Read shelter request
    # --------------------------------------------------

    request = requests_table.get_item(
        Key={"request_id": request_id},
        ConsistentRead=True,
    ).get("Item")

    if not request:
        raise ValueError("Shelter request not found")

    requested_quantity = Decimal(str(request["quantity"]))

    allocated_before = Decimal(
        str(request.get("allocated_quantity", 0))
    )

    # --------------------------------------------------
    # 4. Calculate remaining request quantity
    # --------------------------------------------------

    remaining_request = max(
        Decimal("0"),
        requested_quantity - allocated_before,
    )

    # --------------------------------------------------
    # 5. Validate allocation against demand and stock
    # --------------------------------------------------

    if remaining_request <= 0:
        raise ValueError(
            "Shelter request has already been fully allocated"
        )

    if available_inventory <= 0:
        raise ValueError("No available inventory for allocation")

    if requested_allocation_quantity > remaining_request:
        raise ValueError(
            "Allocation exceeds remaining shelter request quantity"
        )

    if requested_allocation_quantity > available_inventory:
        raise ValueError(
            "Allocation exceeds available inventory"
        )

    # Maximum permitted allocation based on demand and stock
    maximum_allocation_quantity = min(
        remaining_request,
        available_inventory,
    )

    allocation_quantity = min(
        requested_allocation_quantity,
        remaining_request,
        available_inventory,
    )

    # Reject instead of silently reducing the requested quantity
    if requested_allocation_quantity > maximum_allocation_quantity:
        raise ValueError(
            "Requested allocation exceeds maximum permitted quantity"
        )

    if allocation_quantity <= 0:
        raise ValueError(
            "Allocation quantity must be greater than zero"
        )

    # --------------------------------------------------
    # 6. Calculate updated inventory and request values
    # --------------------------------------------------

    available_after = available_before - allocation_quantity

    reserved_after = reserved_before + allocation_quantity

    allocated_after = allocated_before + allocation_quantity

    # --------------------------------------------------
    # 7. Build request concurrency condition
    # --------------------------------------------------

    if "allocated_quantity" in request:
        allocated_check = "allocated_quantity = :old_allocated"

        request_values = {
            ":new_allocated": {
                "N": str(allocated_after)
            },
            ":old_allocated": {
                "N": str(allocated_before)
            },
        }

    else:
        allocated_check = (
            "attribute_not_exists(allocated_quantity)"
        )

        request_values = {
            ":new_allocated": {
                "N": str(allocated_after)
            },
        }

    # --------------------------------------------------
    # 8. Create allocation record
    # --------------------------------------------------

    allocation_id = f"ALC-{uuid4().hex[:12].upper()}"

    now = datetime.now(timezone.utc).isoformat()

    allocation_item = {
        "allocation_id": {"S": allocation_id},
        "request_id": {"S": request_id},
        "created_at": {"S": now},
        "centre_id": {"S": centre_id},
        "inventory_id": {"S": inventory_id},
        "item_name": {
            "S": inventory.get("item_name", "Unknown item")
        },
        "quantity": {"N": str(allocation_quantity)},
        "status": {"S": "Approved"},
    }

    # --------------------------------------------------
    # 9. Execute atomic transaction
    # --------------------------------------------------

    try:
        transaction_client.transact_write_items(
            TransactItems=[
                {
                    "Update": {
                        "TableName": "Inventory",
                        "Key": {
                            "inventory_id": {
                                "S": inventory_id
                            }
                        },
                        "UpdateExpression": (
                            "SET available_quantity = :new_available, "
                            "reserved_quantity = :new_reserved"
                        ),
                        "ConditionExpression": (
                            "available_quantity = :old_available "
                            "AND reserved_quantity = :old_reserved "
                            "AND total_quantity = :old_total "
                            "AND centre_id = :centre"
                        ),
                        "ExpressionAttributeValues": {
                            ":new_available": {
                                "N": str(available_after)
                            },
                            ":new_reserved": {
                                "N": str(reserved_after)
                            },
                            ":old_available": {
                                "N": str(available_before)
                            },
                            ":old_reserved": {
                                "N": str(reserved_before)
                            },
                            ":old_total": {
                                "N": str(total_quantity)
                            },
                            ":centre": {
                                "S": centre_id
                            },
                        },
                    }
                },
                {
                    "Update": {
                        "TableName": "ShelterRequests",
                        "Key": {
                            "request_id": {
                                "S": request_id
                            }
                        },
                        "UpdateExpression": (
                            "SET allocated_quantity = :new_allocated"
                        ),
                        "ConditionExpression": allocated_check,
                        "ExpressionAttributeValues": request_values,
                    }
                },
                {
                    "Put": {
                        "TableName": "Allocations",
                        "Item": allocation_item,
                        "ConditionExpression": (
                            "attribute_not_exists(allocation_id)"
                        ),
                    }
                },
            ]
        )

    except ClientError as error:
        error_code = error.response["Error"]["Code"]

        if error_code == "TransactionCanceledException":
            reasons = error.response.get(
                "CancellationReasons",
                [],
            )

            raise ValueError(
                f"Allocation transaction cancelled: {reasons}"
            ) from error

        raise

    # --------------------------------------------------
    # 10. Return allocation details
    # --------------------------------------------------

    return {
        "allocation_id": allocation_id,
        "request_id": request_id,
        "inventory_id": inventory_id,
        "centre_id": centre_id,
        "quantity": int(allocation_quantity),
        "status": "Approved",
    }
