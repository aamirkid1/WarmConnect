import json
from decimal import Decimal
from datetime import datetime, timezone
from uuid import uuid5, NAMESPACE_URL

from boto3.dynamodb.conditions import Key, Attr
from botocore.exceptions import ClientError

from backend.database.db_client import dynamodb
from backend.auth.protected import protect_endpoint


requests_table = dynamodb.Table("ShelterRequests")
inventory_table = dynamodb.Table("Inventory")


# --------------------------------------------------
# JSON RESPONSE HELPER
# --------------------------------------------------

def json_serializer(value):
    """Convert DynamoDB Decimal values into JSON-compatible numbers."""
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
# GENERAL HELPERS
# --------------------------------------------------

def normalize_item_name(value):
    """
    Normalize item names/categories for matching:
    - convert to string
    - trim leading/trailing whitespace
    - lowercase
    - collapse repeated internal whitespace

    Note: this does not treat different names as synonyms.
    For example, 'Winter Blankets' and 'Blankets' remain different.
    """
    return " ".join(str(value or "").strip().lower().split())


def safe_quantity(value):
    """Return a non-negative integer quantity; invalid values become zero."""
    try:
        quantity = int(value or 0)
    except (ValueError, TypeError, OverflowError):
        return 0

    return max(0, quantity)


def get_effective_available_quantity(inventory_item):
    """
    Calculate the quantity available for new allocations.

    Prefer available_quantity if the inventory service maintains it
    correctly. Otherwise calculate it from total_quantity minus
    reserved_quantity.
    """
    total_quantity = safe_quantity(
        inventory_item.get("total_quantity", 0)
    )

    reserved_quantity = safe_quantity(
        inventory_item.get("reserved_quantity", 0)
    )

    calculated_available = max(
        0,
        total_quantity - reserved_quantity
    )

    if "available_quantity" in inventory_item:
        stored_available = safe_quantity(
            inventory_item.get("available_quantity", 0)
        )

        # Never show more stock than remains after reservations.
        return min(
            stored_available,
            calculated_available
        )

    return calculated_available



def scan_all_items(table, **scan_kwargs):
    """
    Read every page of a DynamoDB Scan.
    DynamoDB Scan responses can be limited to 1 MB, so a single scan()
    may not return all matching records.
    """
    items = []
    kwargs = dict(scan_kwargs)

    while True:
        result = table.scan(**kwargs)
        items.extend(result.get("Items", []))

        last_evaluated_key = result.get("LastEvaluatedKey")
        if not last_evaluated_key:
            break

        kwargs["ExclusiveStartKey"] = last_evaluated_key

    return items


def query_all_items(table, **query_kwargs):
    """Read every page of a DynamoDB Query."""
    items = []
    kwargs = dict(query_kwargs)

    while True:
        result = table.query(**kwargs)
        items.extend(result.get("Items", []))

        last_evaluated_key = result.get("LastEvaluatedKey")
        if not last_evaluated_key:
            break

        kwargs["ExclusiveStartKey"] = last_evaluated_key

    return items


# --------------------------------------------------
# LAMBDA HANDLER
# --------------------------------------------------

def lambda_handler(event, context):
    try:
        event = event or {}
        path = str(event.get("path", "")).rstrip("/")
        method = str(event.get("httpMethod", "")).upper()

        # --------------------------------------------------
        # CORS PREFLIGHT
        # --------------------------------------------------

        if method == "OPTIONS":
            return response(200, {
                "success": True,
                "message": "CORS preflight successful",
            })

        shelter_id = None
        centre_id = None

        # --------------------------------------------------
        # AUTHENTICATION / ROLE ROUTING
        # --------------------------------------------------

        if path.endswith("/shelter/requests"):
            user = protect_endpoint(
                headers=event.get("headers", {}),
                allowed_roles=["shelter"],
            )
            shelter_id = user.get("user_id")

            if not shelter_id:
                return response(401, {
                    "success": False,
                    "message": "Authenticated shelter account has no user_id",
                })

        elif (
            path.endswith("/collection-centre/requests")
            or path.endswith("/collection-centre/requests/matches")
        ):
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

        else:
            return response(404, {
                "success": False,
                "message": "Endpoint not found",
            })

        # --------------------------------------------------
        # POST /shelter/requests
        # CREATE SHELTER REQUEST
        # --------------------------------------------------

        if method == "POST" and path.endswith("/shelter/requests"):
            try:
                body = json.loads(event.get("body") or "{}")
            except (json.JSONDecodeError, TypeError):
                return response(400, {
                    "success": False,
                    "message": "Invalid JSON request body",
                })

            if not isinstance(body, dict):
                return response(400, {
                    "success": False,
                    "message": "Request body must be a JSON object",
                })

            item_name = str(body.get("item_name", "")).strip()
            category = str(body.get("category", "")).strip()
            urgency = str(body.get("urgency", "normal")).strip().lower()
            notes = str(body.get("notes", "")).strip()
            delivery_address = str(body.get("delivery_address", "")).strip()

            # Validate quantity. Reject decimal and string-like invalid values.
            raw_quantity = body.get("quantity", 0)
            try:
                if isinstance(raw_quantity, bool):
                    raise ValueError
                quantity = int(raw_quantity)
                if str(raw_quantity).strip() != str(quantity):
                    # Accept integer-valued JSON numbers such as 10.0 only if
                    # their conversion is exact; reject values like "10.5".
                    if isinstance(raw_quantity, float) and raw_quantity == quantity:
                        pass
                    else:
                        raise ValueError
            except (ValueError, TypeError, OverflowError):
                return response(400, {
                    "success": False,
                    "message": "Quantity must be a positive integer",
                })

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

            if urgency not in ["low", "normal", "high", "critical"]:
                return response(400, {
                    "success": False,
                    "message": "Invalid urgency level",
                })

            # Frontend must generate one submission_id per intentional submit
            # and reuse it for retries of that same submission.
            submission_id = str(body.get("submission_id", "")).strip()

            if not submission_id or len(submission_id) > 128:
                return response(400, {
                    "success": False,
                    "message": "A valid submission_id is required",
                })

            request_id = (
                "REQ-" + uuid5(
                    NAMESPACE_URL,
                    f"warmconnect:{shelter_id}:{submission_id}",
                ).hex[:24].upper()
            )

            created_at = datetime.now(timezone.utc).isoformat()

            request_item = {
                "request_id": request_id,
                "submission_id": submission_id,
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

            try:
                requests_table.put_item(
                    Item=request_item,
                    ConditionExpression="attribute_not_exists(request_id)",
                )

                return response(201, {
                    "success": True,
                    "message": "Shelter request created successfully",
                    "request": request_item,
                    "duplicate": False,
                })

            except ClientError as exc:
                error_code = exc.response.get("Error", {}).get("Code")

                if error_code != "ConditionalCheckFailedException":
                    raise

                existing_result = requests_table.get_item(
                    Key={"request_id": request_id},
                    ConsistentRead=True,
                )
                existing_request = existing_result.get("Item")

                if not existing_request:
                    return response(409, {
                        "success": False,
                        "message": (
                            "Request submission already exists but "
                            "could not be retrieved"
                        ),
                    })

                return response(200, {
                    "success": True,
                    "message": (
                        "This submission was already processed; "
                        "returning the existing request"
                    ),
                    "request": existing_request,
                    "duplicate": True,
                })

        # --------------------------------------------------
        # GET /shelter/requests
        # RETRIEVE REQUESTS FOR THE SIGNED-IN SHELTER
        # --------------------------------------------------

        if method == "GET" and path.endswith("/shelter/requests"):
            requests = query_all_items(
                requests_table,
                IndexName="ShelterRequestsIndex",
                KeyConditionExpression=Key("shelter_id").eq(shelter_id),
                ScanIndexForward=False,
            )

            return response(200, {
                "success": True,
                "message": "Shelter requests retrieved successfully",
                "count": len(requests),
                "requests": requests,
            })

        # --------------------------------------------------
        # GET /collection-centre/requests
        # RETRIEVE ALL SHELTER REQUESTS
        # --------------------------------------------------

        if method == "GET" and path.endswith("/collection-centre/requests"):
            requests = scan_all_items(requests_table)

            return response(200, {
                "success": True,
                "message": "Shelter requests retrieved successfully",
                "count": len(requests),
                "requests": requests,
            })

        # --------------------------------------------------
        # GET /collection-centre/requests/matches
        # SMART MATCHING
        # --------------------------------------------------

        if method == "GET" and path.endswith("/collection-centre/requests/matches"):
            pending_requests = scan_all_items(
                requests_table,
                FilterExpression=Attr("status").eq("pending"),
            )

            inventory_items = scan_all_items(
                inventory_table,
                FilterExpression=Attr("centre_id").eq(centre_id),
            )

            # Aggregate available stock by normalized item name + category.
            # This handles duplicate inventory rows for the same item.
            stock_by_item = {}

            for inventory_item in inventory_items:
                inventory_name = normalize_item_name(
                    inventory_item.get("item_name")
                )
                inventory_category = normalize_item_name(
                    inventory_item.get("category")
                )

                if not inventory_name or not inventory_category:
                    continue

                available = get_effective_available_quantity(
                    inventory_item
                )

                stock_key = (inventory_name, inventory_category)
                stock_by_item[stock_key] = (
                    stock_by_item.get(stock_key, 0) + available
                )

            matches = []

            for shelter_request in pending_requests:
                requested_name = normalize_item_name(
                    shelter_request.get("item_name")
                )
                requested_category = normalize_item_name(
                    shelter_request.get("category")
                )
                requested_quantity = safe_quantity(
                    shelter_request.get("quantity", 0)
                )

                stock_key = (requested_name, requested_category)
                available_quantity = stock_by_item.get(stock_key, 0)

                if requested_quantity > 0 and available_quantity >= requested_quantity:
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

            # Put actionable matches first, then urgent requests.
            urgency_order = {
                "critical": 0,
                "high": 1,
                "normal": 2,
                "low": 3,
            }
            status_order = {
                "full": 0,
                "partial": 1,
                "unavailable": 2,
            }

            matches.sort(
                key=lambda match: (
                    status_order.get(match.get("match_status"), 3),
                    urgency_order.get(
                        str(match["request"].get("urgency", "normal")).lower(),
                        2,
                    ),
                    str(match["request"].get("created_at", "")),
                )
            )

            return response(200, {
                "success": True,
                "message": "Smart matching completed successfully",
                "count": len(matches),
                "matches": matches,
            })

        # --------------------------------------------------
        # UNKNOWN METHOD / ENDPOINT
        # --------------------------------------------------

        return response(405, {
            "success": False,
            "message": "Method not allowed for this endpoint",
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
