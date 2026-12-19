
import json
from decimal import Decimal
from datetime import datetime, timezone
from uuid import uuid4

from boto3.dynamodb.conditions import Key, Attr

from backend.database.db_client import dynamodb
from backend.auth.protected import protect_endpoint


requests_table = dynamodb.Table("ShelterRequests")
inventory_table = dynamodb.Table("Inventory")

# --------------------------------------------------
# JSON RESPONSE HELPER
# --------------------------------------------------

def json_serializer(value):
    """
    Convert DynamoDB Decimal values into JSON-compatible numbers.
    """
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
            "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
        },
        "body": json.dumps(body, default=json_serializer),
    }


# --------------------------------------------------
# LAMBDA HANDLER
# --------------------------------------------------

def lambda_handler(event, context):
    try:
        path = event.get("path", "").rstrip("/")
        method = event.get("httpMethod", "").upper()

        # --------------------------------------------------
        # CORS PREFLIGHT
        # --------------------------------------------------

        if method == "OPTIONS":
            return response(200, {
                "success": True,
                "message": "CORS preflight successful",
            })

        # --------------------------------------------------
        # AUTHENTICATION
        # Only authenticated shelter users are allowed
        # --------------------------------------------------
        '''
        user = protect_endpoint(
            headers=event.get("headers", {}),
            allowed_roles=["shelter"],
        )

        shelter_id = user["user_id"]
        '''
        if path.endswith("/shelter/requests"):

            user = protect_endpoint(
                headers=event.get("headers", {}),
                allowed_roles=["shelter"],
            )

            shelter_id = user["user_id"]


        elif (
            path.endswith("/collection-centre/requests")
            or path.endswith("/collection-centre/requests/matches")
        ):

            user = protect_endpoint(
                headers=event.get("headers", {}),
                allowed_roles=["collection_centre"],
            )

            centre_id = user.get("centre_id")

            if path.endswith("/matches") and not centre_id:
                return response(400, {
                    "success": False,
                    "message": "Collection centre is not assigned to this account",
                })

        # --------------------------------------------------
        # POST /shelter/requests
        # CREATE SHELTER REQUEST
        # --------------------------------------------------

        if method == "POST" and path.endswith("/shelter/requests"):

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

            # Extract request details

            item_name = str(
                body.get("item_name", "")
            ).strip()

            category = str(
                body.get("category", "")
            ).strip()

            urgency = str(
                body.get("urgency", "normal")
            ).strip().lower()

            notes = str(
                body.get("notes", "")
            ).strip()

            delivery_address = str(
                body.get("delivery_address", "")
            ).strip()

            # Validate quantity

            try:
                quantity = int(body.get("quantity", 0))

            except (ValueError, TypeError):
                return response(400, {
                    "success": False,
                    "message": "Quantity must be a positive integer",
                })

            # Required fields

            if not item_name or not category:
                return response(400, {
                    "success": False,
                    "message": "Item name and category are required",
                })

            if quantity <= 0:
                return response(400, {
                    "success": False,
                    "message": "Quantity must be greater than zero",
                })

            # Validate urgency

            if urgency not in [
                "low",
                "normal",
                "high",
                "critical",
            ]:
                return response(400, {
                    "success": False,
                    "message": "Invalid urgency level",
                })

            # Generate request details

            request_id = (
                f"REQ-{uuid4().hex[:12].upper()}"
            )

            created_at = datetime.now(
                timezone.utc
            ).isoformat()

            request_item = {
                "request_id": request_id,
                "shelter_id": shelter_id,
                "item_name": item_name,
                "category": category,
                "quantity": quantity,
                "urgency": urgency,
                "notes": notes,
                "delivery_address": delivery_address,
                "status": "pending",
                "created_at": created_at,
            }

            # Save request to DynamoDB

            requests_table.put_item(
                Item=request_item,
                ConditionExpression="attribute_not_exists(request_id)",
            )

            return response(201, {
                "success": True,
                "message": "Shelter request created successfully",
                "request": request_item,
            })

        # --------------------------------------------------
        # GET /shelter/requests
        # RETRIEVE SHELTER REQUESTS
        # --------------------------------------------------

        if method == "GET" and path.endswith("/shelter/requests"):

            result = requests_table.query(
                IndexName="ShelterRequestsIndex",
                KeyConditionExpression=Key(
                    "shelter_id"
                ).eq(shelter_id),
                ScanIndexForward=False,
            )

            requests = result.get("Items", [])

            return response(200, {
                "success": True,
                "message": "Shelter requests retrieved successfully",
                "count": len(requests),
                "requests": requests,
            })

        # GET /collection-centre/requests
        # RETRIEVE ALL SHELTER REQUESTS
        if method == "GET" and path.endswith("/collection-centre/requests"):

            result = requests_table.scan()

            requests = result.get("Items", [])

            return response(200, {
                "success": True,
                "message": "Shelter requests retrieved successfully",
                "count": len(requests),
                "requests": requests,
            })

        # GET /collection-centre/requests/matches
        if method == "GET" and path.endswith("/collection-centre/requests/matches"):

            # Fetch pending shelter requests
            request_result = requests_table.scan(
                FilterExpression=Attr("status").eq("pending")
            )

            pending_requests = request_result.get("Items", [])

            # Fetch inventory belonging to this collection centre
            inventory_result = inventory_table.scan(
                FilterExpression=Attr("centre_id").eq(centre_id)
            )

            inventory_items = inventory_result.get("Items", [])

            matches = []

            for shelter_request in pending_requests:
                requested_name = shelter_request.get("item_name", "").strip().lower()
                requested_category = shelter_request.get("category", "").strip().lower()

                available_quantity = 0

                for inventory_item in inventory_items:
                    inventory_name = inventory_item.get("item_name", "").strip().lower()
                    inventory_category = inventory_item.get("category", "").strip().lower()

                    if (
                        requested_name == inventory_name
                        and requested_category == inventory_category
                    ):
                        available_quantity += int(
                            inventory_item.get("available_quantity", 0)
                        )

                requested_quantity = int(shelter_request.get("quantity", 0))

                if available_quantity >= requested_quantity:
                    match_status = "full"
                elif available_quantity > 0:
                    match_status = "partial"
                else:
                    match_status = "unavailable"

                matches.append({
                    "request": shelter_request,
                    "available_quantity": available_quantity,
                    "requested_quantity": requested_quantity,
                    "match_status": match_status,
                })

            return response(200, {
                "success": True,
                "message": "Smart matching completed successfully",
                "count": len(matches),
                "matches": matches,
            })

        # --------------------------------------------------
        # UNKNOWN ENDPOINT
        # --------------------------------------------------

        return response(404, {
            "success": False,
            "message": "Endpoint not found",
        })

    # --------------------------------------------------
    # ERROR HANDLING
    # --------------------------------------------------

    except PermissionError as exc:
        return response(403, {
            "success": False,
            "message": str(exc),
        })

    except Exception as exc:
        print(
            f"[ERROR] ShelterRequestsFunction: {exc}",
            flush=True,
        )

        return response(500, {
            "success": False,
            "message": "Internal server error",
        })
