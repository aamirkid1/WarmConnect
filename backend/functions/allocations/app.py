import os
import json
from datetime import datetime, timezone
from uuid import uuid4
from decimal import Decimal

import boto3
from boto3.dynamodb.conditions import Key, Attr
from botocore.exceptions import ClientError

from backend.database.db_client import dynamodb
from backend.auth.protected import protect_endpoint

from boto3.dynamodb.types import TypeSerializer

# DynamoDB tables
allocations_table = dynamodb.Table("Allocations")
inventory_table = dynamodb.Table("Inventory")
requests_table = dynamodb.Table("ShelterRequests")


# Independent DynamoDB client for transactions
transaction_client = boto3.client(
    "dynamodb",
    endpoint_url=os.environ.get(
        "DYNAMODB_ENDPOINT",
        "http://localhost:8000"
    ),
    region_name="ap-south-1",
    aws_access_key_id="local",
    aws_secret_access_key="local",
)

serializer = TypeSerializer()

def serialize_item(item):
    """
    Convert a Python dictionary into DynamoDB AttributeValues.
    """
    return {
        key: serializer.serialize(value)
        for key, value in item.items()
    }

def serialize_values(values):
    """
    Convert expression values into DynamoDB AttributeValues.
    """
    return {
        key: serializer.serialize(value)
        for key, value in values.items()
    }

def json_serializer(value):
    #Convert DynamoDB Decimal values into JSON-compatible numbers.

    if isinstance(value, Decimal):
        if value % 1 == 0:
            return int(value)
        return float(value)

    raise TypeError(
        f"Object of type {type(value).__name__} is not JSON serializable"
    )


def response(status_code, body):
    return {
        "statusCode": status_code,
        "headers": {
            "Content-Type": "application/json",
            "Access-Control-Allow-Origin": "http://localhost:3000",
            "Access-Control-Allow-Headers": "Content-Type,Authorization",
            "Access-Control-Allow-Methods": "GET,POST,PATCH,OPTIONS",
        },
        "body": json.dumps(body, default=json_serializer),
    }

def lambda_handler(event, context):
    path = event.get("path", "").rstrip("/")
    method = event.get("httpMethod", "").upper()

    if method == "OPTIONS":
        return response(200, {"success": True})

    try:
        user = protect_endpoint(
            headers=event.get("headers", {}),
            allowed_roles=["collection_centre"],
        )

        centre_id = user.get("centre_id")

        if not centre_id:
            return response(400, {
                "success": False,
                "message": "Collection centre is not assigned to this account",
            })

    except PermissionError as error:
        return response(403, {
            "success": False,
            "message": str(error),
        })

    except Exception as error:
        print("[ALLOCATIONS] Authentication error:", str(error), flush=True)

        return response(500, {
            "success": False,
            "message": "Authentication failed",
        })

    # PATCH /collection-centre/allocations
    # CANCEL A RESERVED ALLOCATION

    if method == "PATCH" and path.endswith("/collection-centre/allocations"):

        try:
            body = json.loads(event.get("body") or "{}")

        except json.JSONDecodeError:
            return response(400, {
                "success": False,
                "message": "Invalid JSON request body",
            })

        allocation_id = str(body.get("allocation_id", "")).strip()

        if not allocation_id:
            return response(400, {
                "success": False,
                "message": "Allocation ID is required",
            })

        allocation_result = allocations_table.get_item(
            Key={"allocation_id": allocation_id}
        )

        allocation = allocation_result.get("Item")

        if not allocation:
            return response(404, {
                "success": False,
                "message": "Allocation not found",
            })

        if allocation.get("centre_id") != centre_id:
            return response(403, {
                "success": False,
                "message": "You cannot cancel another centre's allocation",
            })

        if allocation.get("status") != "reserved":
            return response(409, {
                "success": False,
                "message": "Only reserved allocations can be cancelled",
            })

        quantity = int(allocation.get("quantity", 0))
        inventory_id = allocation.get("inventory_id")
        request_id = allocation.get("request_id")

        try:
            transaction_client.transact_write_items(
                TransactItems=[

                    # 1. Return quantity to available inventory
                    {
                        "Update": {
                            "TableName": "Inventory",
                            "Key": serialize_item({
                                "inventory_id": inventory_id,
                            }),
                            "UpdateExpression": (
                                "SET available_quantity = available_quantity + :quantity, "
                                "reserved_quantity = reserved_quantity - :quantity"
                            ),
                            "ConditionExpression": (
                                "centre_id = :centre_id AND "
                                "reserved_quantity >= :quantity"
                            ),
                            "ExpressionAttributeValues": serialize_values({
                                ":quantity": quantity,
                                ":centre_id": centre_id,
                            }),
                        }
                    },

                    # 2. Reduce allocated quantity on the shelter request
                    {
                        "Update": {
                            "TableName": "ShelterRequests",
                            "Key": serialize_item({
                                "request_id": request_id,
                            }),
                            "UpdateExpression": (
                                "SET allocated_quantity = allocated_quantity - :quantity"
                            ),
                            "ConditionExpression": (
                                "allocated_quantity >= :quantity"
                            ),
                            "ExpressionAttributeValues": serialize_values({
                                ":quantity": quantity,
                            }),
                        }
                    },

                    # 3. Mark the allocation as cancelled
                    {
                        "Update": {
                            "TableName": "Allocations",
                            "Key": serialize_item({
                                "allocation_id": allocation_id,
                            }),
                            "UpdateExpression": "SET #status = :cancelled",
                            "ConditionExpression": (
                                "centre_id = :centre_id AND #status = :reserved"
                            ),
                            "ExpressionAttributeNames": {
                                "#status": "status",
                            },
                            "ExpressionAttributeValues": serialize_values({
                                ":centre_id": centre_id,
                                ":reserved": "reserved",
                                ":cancelled": "cancelled",
                            }),
                        }
                    },

                    # 4. Mark the corresponding delivery as cancelled
                    {
                        "Update": {
                            "TableName": "Deliveries",
                            "Key": serialize_item({
                                "delivery_id": allocation.get("delivery_id"),
                            }),
                            "UpdateExpression": "SET #status = :cancelled",
                            "ConditionExpression": "#status = :available",
                            "ExpressionAttributeNames": {
                                "#status": "status",
                            },
                            "ExpressionAttributeValues": serialize_values({
                                ":available": "available",
                                ":cancelled": "cancelled",
                            }),
                        }
                    },
                ]
            )

            return response(200, {
                "success": True,
                "message": "Allocation cancelled and inventory restored successfully",
            })

        except ClientError as error:
            error_code = error.response.get("Error", {}).get("Code")

            if error_code in [
                "TransactionCanceledException",
                "ConditionalCheckFailedException",
            ]:
                return response(409, {
                    "success": False,
                    "message": (
                        "Allocation could not be cancelled. "
                        "Its status or quantities may have changed. Please refresh."
                    ),
                })

            print("[ALLOCATIONS] Cancellation error:", str(error), flush=True)

            return response(500, {
                "success": False,
                "message": "Failed to cancel allocation",
            })

    # GET /collection-centre/allocations
    # VIEW ALLOCATIONS CREATED BY THIS CENTRE

    if method == "GET" and path.endswith("/collection-centre/allocations"):

        try:
            allocations = []
            scan_kwargs = {
                "FilterExpression": Attr("centre_id").eq(centre_id)
            }

            while True:
                result = allocations_table.scan(**scan_kwargs)
                allocations.extend(result.get("Items", []))

                last_key = result.get("LastEvaluatedKey")
                if not last_key:
                    break

                scan_kwargs["ExclusiveStartKey"] = last_key

            allocations.sort(
                key=lambda item: item.get("created_at", ""),
                reverse=True
            )

            return response(200, {
                "success": True,
                "allocations": allocations,
            })

        except Exception as error:
            print("[ALLOCATIONS] Fetch error:", str(error), flush=True)

            return response(500, {
                "success": False,
                "message": "Failed to retrieve allocations",
            })

    # POST /collection-centre/allocations
    # CREATE AN ALLOCATION

    if method == "POST" and path.endswith("/collection-centre/allocations"):

        try:
            body = json.loads(event.get("body") or "{}")

        except json.JSONDecodeError:
            return response(400, {
                "success": False,
                "message": "Invalid JSON request body",
            })

        if not isinstance(body, dict):
            return response(400, {
                "success": False,
                "message": "Request body must be a JSON object",
            })

        request_id = str(body.get("request_id", "")).strip()
        inventory_id = str(body.get("inventory_id", "")).strip()
        quantity = body.get("quantity")

        if not request_id or not inventory_id:
            return response(400, {
                "success": False,
                "message": "Request ID and inventory ID are required",
            })

        if isinstance(quantity, bool):
            return response(400, {
                "success": False,
                "message": "Quantity must be a positive whole number",
            })

        try:
            quantity = int(quantity)

        except (ValueError, TypeError):
            return response(400, {
                "success": False,
                "message": "Quantity must be a positive whole number",
            })

        if quantity <= 0:
            return response(400, {
                "success": False,
                "message": "Quantity must be greater than zero",
            })
        
        # Retrieve the shelter request
        request_result = requests_table.get_item(
            Key={"request_id": request_id}
        )

        shelter_request = request_result.get("Item")

        if not shelter_request:
            return response(404, {
                "success": False,
                "message": "Shelter request not found",
            })

        # Allow pending and partially allocated requests to receive
        # additional stock. Fully allocated/closed requests are rejected.
        request_status = str(
            shelter_request.get("status", "pending")
        ).strip().lower()

        if request_status not in {"pending", "partially_allocated"}:
            return response(409, {
                "success": False,
                "message": "This shelter request is no longer available for allocation",
                "request_status": request_status,
            })

        # Retrieve the inventory item
        inventory_result = inventory_table.get_item(
            Key={"inventory_id": inventory_id}
        )

        inventory_item = inventory_result.get("Item")

        if not inventory_item:
            return response(404, {
                "success": False,
                "message": "Inventory item not found",
            })

        # Verify inventory ownership
        if inventory_item.get("centre_id") != centre_id:
            return response(403, {
                "success": False,
                "message": "You cannot allocate inventory belonging to another collection centre",
            })

        # Verify item compatibility
        if (
            inventory_item.get("item_name", "").strip().lower()
            != shelter_request.get("item_name", "").strip().lower()
            or inventory_item.get("category", "").strip().lower()
            != shelter_request.get("category", "").strip().lower()
        ):
            return response(400, {
                "success": False,
                "message": "Inventory item does not match the shelter request",
            })

        # Check remaining requested quantity
        requested_quantity = int(shelter_request.get("quantity", 0))
        allocated_quantity = int(
            shelter_request.get("allocated_quantity", 0)
        )

        remaining_quantity = requested_quantity - allocated_quantity

        if quantity > remaining_quantity:
            return response(409, {
                "success": False,
                "message": "Allocation exceeds the remaining requested quantity",
                "remaining_quantity": remaining_quantity,
            })

        # Check available inventory
        available_quantity = int(
            inventory_item.get("available_quantity", 0)
        )

        if quantity > available_quantity:
            return response(409, {
                "success": False,
                "message": "Insufficient available inventory",
                "available_quantity": available_quantity,
            })
        
        # Generate allocation details
        allocation_id = f"ALC-{uuid4().hex[:12].upper()}"
        created_at = datetime.now(timezone.utc).isoformat()
        delivery_id = f"DLV-{uuid4().hex[:12].upper()}"

        allocation_item = {
            "allocation_id": allocation_id,
            "request_id": request_id,
            "inventory_id": inventory_id,
            "centre_id": centre_id,
            "shelter_id": shelter_request.get("shelter_id"),
            "item_name": shelter_request.get("item_name"),
            "category": shelter_request.get("category"),
            "quantity": quantity,
            "status": "reserved",
            "created_at": created_at,
            "delivery_id": delivery_id,
        }

        delivery_item = {
            "delivery_id": delivery_id,
            "allocation_id": allocation_id,
            "request_id": request_id,
            "centre_id": centre_id,
            "shelter_id": shelter_request.get("shelter_id"),
            "item_name": shelter_request.get("item_name"),
            "category": shelter_request.get("category"),
            "urgency": shelter_request.get("urgency", "normal"),
            "quantity": quantity,
            "delivery_address": shelter_request.get("delivery_address"),
            "status": "available",
            "created_at": created_at,
        }

        # Prepare DynamoDB transaction
        try:
            transaction_client.transact_write_items(
                TransactItems=[

                    # 1. Reserve inventory
                    {
                        "Update": {
                            "TableName": "Inventory",
                            "Key": serialize_item({
                                "inventory_id": inventory_id,
                            }),
                            "UpdateExpression": (
                                "SET available_quantity = available_quantity - :quantity, "
                                "reserved_quantity = if_not_exists(reserved_quantity, :zero) + :quantity"
                            ),
                            "ConditionExpression": (
                                "centre_id = :centre_id AND "
                                "available_quantity >= :quantity"
                            ),
                            "ExpressionAttributeValues": serialize_values({
                                ":quantity": quantity,
                                ":zero": 0,
                                ":centre_id": centre_id,
                            }),
                        }
                    },

                    # 2. Update allocated quantity on the shelter request
                    {
                        "Update": {
                            "TableName": "ShelterRequests",
                            "Key": serialize_item({
                                "request_id": request_id,
                            }),
                            "UpdateExpression": (
                                "SET allocated_quantity = "
                                "if_not_exists(allocated_quantity, :zero) + :quantity, "
                                "#status = :new_status"
                            ),
                            "ConditionExpression": (
                                "(#status = :pending OR #status = :partial) AND "
                                "(attribute_not_exists(allocated_quantity) "
                                "OR allocated_quantity <= :maximum)"
                            ),
                            "ExpressionAttributeNames": {
                                "#status": "status",
                            },
                            "ExpressionAttributeValues": serialize_values({
                                ":zero": 0,
                                ":quantity": quantity,
                                ":pending": "pending",
                                ":partial": "partially_allocated",
                                ":new_status": (
                                    "allocated"
                                    if allocated_quantity + quantity >= requested_quantity
                                    else "partially_allocated"
                                ),
                                ":maximum": requested_quantity - quantity,
                            }),
                        }
                    },

                    # 3. Create allocation record
                    {
                        "Put": {
                            "TableName": "Allocations",
                            "Item": serialize_item(allocation_item),
                            "ConditionExpression": (
                                "attribute_not_exists(allocation_id)"
                            ),
                        }
                    },

                    # 4. Create corresponding delivery record
                    {
                        "Put": {
                            "TableName": "Deliveries",
                            "Item": serialize_item(delivery_item),
                            "ConditionExpression": (
                                "attribute_not_exists(delivery_id)"
                            ),
                        }
                    },
                ]
            )

            return response(201, {
                "success": True,
                "message": "Inventory allocated successfully",
                "allocation": allocation_item,
            })

        except ClientError as error:
            error_code = error.response.get("Error", {}).get("Code")

            if error_code in [
                "TransactionCanceledException",
                "ConditionalCheckFailedException",
            ]:
                return response(409, {
                    "success": False,
                    "message": (
                        "Allocation could not be completed. "
                        "Stock or request quantities may have changed. "
                        "Please refresh and try again."
                    ),
                })

            print("[ALLOCATIONS] Transaction error:", str(error), flush=True)

            return response(500, {
                "success": False,
                "message": "Failed to create allocation",
            })

    return response(404, {
        "success": False,
        "message": "Endpoint not found",
    })