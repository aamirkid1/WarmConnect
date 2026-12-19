import json
from datetime import datetime, timezone
from uuid import uuid4

from backend.database.db_client import dynamodb
from backend.auth.protected import protect_endpoint
from boto3.dynamodb.conditions import Key
from botocore.exceptions import ClientError

inventory_table = dynamodb.Table("Inventory")
LOW_STOCK_THRESHOLD = 5

def response(status_code, body):
    return {
        "statusCode": status_code,
        "headers": {
            "Content-Type": "application/json",
            "Access-Control-Allow-Origin": "http://localhost:3000",
            "Access-Control-Allow-Headers": "Content-Type,Authorization",
            "Access-Control-Allow-Methods": "GET,POST,PATCH,OPTIONS",
        },
        "body": json.dumps(body, default=str),
    }

def lambda_handler(event, context):
    path = event.get("path", "")
    method = event.get("httpMethod", "")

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
        print("[INVENTORY] Authentication error:", str(error), flush=True)
        return response(500, {
            "success": False,
            "message": "Authentication failed",
        })

    if method == "GET":
        try:
            result = inventory_table.query(
                IndexName="CentreInventoryIndex",
                KeyConditionExpression=Key("centre_id").eq(centre_id),
            )

            items = result.get("Items", [])

            for item in items:
                item["low_stock"] = (
                    item.get("available_quantity", 0) <= LOW_STOCK_THRESHOLD
                )

            return response(200, {
                "success": True,
                "inventory": items,
            })

        except Exception as error:
            print("[INVENTORY] Fetch error:", str(error), flush=True)

            return response(500, {
                "success": False,
                "message": "Failed to fetch inventory",
            })

    if method == "POST":
        try:
            body = json.loads(event.get("body") or "{}")

            item_name = body.get("item_name", "").strip()
            category = body.get("category", "").strip()
            condition = body.get("condition", "").strip()
            location = body.get("location", "").strip()
            quantity = body.get("quantity")

            if not item_name or not category or not condition or not location:
                return response(400, {
                    "success": False,
                    "message": "Item name, category, condition and location are required",
                })

            if condition not in ["New", "Good", "Used"]:
                return response(400, {
                    "success": False,
                    "message": "Condition must be New, Good or Used",
                })

            try:
                quantity = int(quantity)
            except (TypeError, ValueError):
                return response(400, {
                    "success": False,
                    "message": "Quantity must be a positive whole number",
                })

            if quantity <= 0:
                return response(400, {
                    "success": False,
                    "message": "Quantity must be greater than zero",
                })

            inventory_id = f"INV-{uuid4().hex[:12].upper()}"
            created_at = datetime.now(timezone.utc).isoformat()

            inventory_item = {
                "inventory_id": inventory_id,
                "centre_id": centre_id,
                "item_name": item_name,
                "category": category,
                "condition": condition,
                "location": location,
                "total_quantity": quantity,
                "available_quantity": quantity,
                "reserved_quantity": 0,
                "created_at": created_at,
            }

            inventory_table.put_item(Item=inventory_item)

            return response(201, {
                "success": True,
                "message": "Inventory added successfully",
                "inventory": inventory_item,
            })

        except Exception as error:
            print("[INVENTORY] Add stock error:", str(error), flush=True)

            return response(500, {
                "success": False,
                "message": "Failed to add inventory",
            })
        
    if method == "PATCH":
        try:
            body = json.loads(event.get("body") or "{}")

            inventory_id = body.get("inventory_id", "").strip()
            adjustment = body.get("adjustment")

            if not inventory_id:
                return response(400, {
                    "success": False,
                    "message": "Inventory ID is required",
                })

            if isinstance(adjustment, bool):
                return response(400, {
                    "success": False,
                    "message": "Adjustment must be a whole number",
                })

            try:
                adjustment = int(adjustment)
            except (TypeError, ValueError):
                return response(400, {
                    "success": False,
                    "message": "Adjustment must be a whole number",
                })

            if adjustment == 0:
                return response(400, {
                    "success": False,
                    "message": "Adjustment cannot be zero",
                })

        except Exception as error:
            return response(400, {
                "success": False,
                "message": "Invalid request body",
            })
        try:
            minimum_available = abs(adjustment) if adjustment < 0 else 0

            result = inventory_table.update_item(
                Key={
                    "inventory_id": inventory_id,
                },
                UpdateExpression=(
                    "SET total_quantity = total_quantity + :adjustment, "
                    "available_quantity = available_quantity + :adjustment"
                ),
                ConditionExpression=(
                    "centre_id = :centre_id AND "
                    "available_quantity >= :minimum_available"
                ),
                ExpressionAttributeValues={
                    ":adjustment": adjustment,
                    ":centre_id": centre_id,
                    ":minimum_available": minimum_available,
                },
                ReturnValues="ALL_NEW",
            )

            return response(200, {
                "success": True,
                "message": "Stock updated successfully",
                "inventory": result.get("Attributes", {}),
            })

        except ClientError as error:
            error_code = error.response.get("Error", {}).get("Code")

            if error_code == "ConditionalCheckFailedException":
                return response(409, {
                    "success": False,
                    "message": "Insufficient available stock or inventory item not found",
                })

            print("[INVENTORY] Update error:", str(error), flush=True)

            return response(500, {
                "success": False,
                "message": "Failed to update stock",
            })
        
    return response(405, {
        "success": False,
        "message": "Method not allowed",
    })
    