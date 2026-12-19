import json
import traceback
from decimal import Decimal

from backend.auth.protected import protect_endpoint
from backend.volunteer.volunteer_service import (
    get_available_deliveries,
    get_my_deliveries,
    claim_volunteer_delivery,
    release_volunteer_delivery,
    update_volunteer_delivery_status,
)


def json_serializer(value):
    if isinstance(value, Decimal):
        return int(value) if value % 1 == 0 else float(value)

    raise TypeError(f"Object of type {type(value).__name__} is not JSON serializable")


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


def lambda_handler(event, context):
    method = event.get("httpMethod", "").upper()
    path = event.get("path", "").rstrip("/")

    if method == "OPTIONS":
        return response(200, {"success": True})

    try:
        auth = protect_endpoint(
            headers=event.get("headers", {}),
            allowed_roles=["volunteer"],
        )
        volunteer_id = auth["user_id"]

        if method == "GET" and path == "/volunteer/deliveries/available":
            deliveries = get_available_deliveries()
            return response(200, {"success": True, "deliveries": deliveries})

        if method == "GET" and path == "/volunteer/deliveries/mine":
            deliveries = get_my_deliveries(volunteer_id)
            return response(200, {"success": True, "deliveries": deliveries})

        if (
            method == "POST"
            and path.startswith("/volunteer/deliveries/")
            and path.endswith("/claim")
        ):
            delivery_id = path.split("/")[-2]
            delivery = claim_volunteer_delivery(delivery_id, volunteer_id)
            return response(200, {
                "success": True,
                "message": "Delivery claimed successfully",
                "delivery": delivery,
            })

        if (
            method == "POST"
            and path.startswith("/volunteer/deliveries/")
            and path.endswith("/release")
        ):
            delivery_id = path.split("/")[-2]
            delivery = release_volunteer_delivery(delivery_id, volunteer_id)
            return response(200, {
                "success": True,
                "message": "Delivery released successfully",
                "delivery": delivery,
            })

        if (
            method == "POST"
            and path.startswith("/volunteer/deliveries/")
            and path.endswith("/status")
        ):
            delivery_id = path.split("/")[-2]
            body = json.loads(event.get("body") or "{}")

            if not isinstance(body, dict):
                return response(400, {
                    "success": False,
                    "message": "Request body must be a JSON object",
                })

            new_status = body.get("status")

            if not isinstance(new_status, str):
                return response(400, {
                    "success": False,
                    "message": "A valid delivery status is required",
                })

            delivery = update_volunteer_delivery_status(
                delivery_id,
                volunteer_id,
                new_status,
            )

            return response(200, {
                "success": True,
                "message": "Delivery status updated successfully",
                "delivery": delivery,
            })

        return response(404, {"success": False, "message": "Endpoint not found"})

    except PermissionError as error:
        return response(403, {"success": False, "message": str(error)})

    except ValueError as error:
        return response(400, {"success": False, "message": str(error)})

    except Exception as error:
        print(f"Volunteer API error: {error}")
        traceback.print_exc()
        return response(500, {
            "success": False,
            "message": "An internal server error occurred",
        })
