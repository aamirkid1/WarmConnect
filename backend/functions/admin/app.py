import json
import os
from datetime import datetime, timezone
from decimal import Decimal

import boto3
from botocore.exceptions import ClientError

from backend.auth.protected import protect_endpoint


# --------------------------------------------------
# DYNAMODB CONNECTION
# --------------------------------------------------

DYNAMODB_ENDPOINT = os.getenv("DYNAMODB_ENDPOINT")

dynamodb = boto3.resource(
    "dynamodb",
    endpoint_url=DYNAMODB_ENDPOINT,
    region_name=os.getenv("AWS_DEFAULT_REGION", "ap-south-1"),
)

reports_table = dynamodb.Table("AssistanceReports")
shelter_requests_table = dynamodb.Table("ShelterRequests")
users_table = dynamodb.Table("Users")
collection_centres_table = dynamodb.Table("CollectionCentres")


# --------------------------------------------------
# JSON RESPONSE HELPER
# --------------------------------------------------

def json_serializer(value):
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
            "Access-Control-Allow-Methods": "GET,PATCH,OPTIONS",
        },
        "body": json.dumps(body, default=json_serializer),
    }


# --------------------------------------------------
# REQUEST BODY HELPER
# --------------------------------------------------

def parse_body(event):
    try:
        body = json.loads(event.get("body") or "{}")
    except json.JSONDecodeError:
        raise ValueError("Invalid JSON request body")

    if not isinstance(body, dict):
        raise ValueError("Request body must be a JSON object")

    return body


# --------------------------------------------------
# DYNAMODB COUNT HELPERS
# --------------------------------------------------

def count_items(table):
    """
    Count all records in a table.
    Uses paginated scans.
    """

    total = 0
    scan_kwargs = {
        "Select": "COUNT",
    }

    while True:
        result = table.scan(**scan_kwargs)
        total += result.get("Count", 0)

        last_key = result.get("LastEvaluatedKey")

        if not last_key:
            break

        scan_kwargs["ExclusiveStartKey"] = last_key

    return total


def count_reports_by_status(status):
    """
    Count reports whose status matches the supplied value.
    Status comparison is case-insensitive.
    """

    total = 0
    scan_kwargs = {
        "FilterExpression": "attribute_exists(#status)",
        "ExpressionAttributeNames": {
            "#status": "status",
        },
        "ProjectionExpression": "#status",
    }

    while True:
        result = reports_table.scan(**scan_kwargs)

        for item in result.get("Items", []):
            if item.get("status", "").lower() == status.lower():
                total += 1

        last_key = result.get("LastEvaluatedKey")

        if not last_key:
            break

        scan_kwargs["ExclusiveStartKey"] = last_key

    return total


def count_high_urgency_reports():
    """
    Count reports with high or critical urgency.
    """

    total = 0
    scan_kwargs = {
        "ProjectionExpression": "#urgency",
        "ExpressionAttributeNames": {
            "#urgency": "urgency",
        },
    }

    while True:
        result = reports_table.scan(**scan_kwargs)

        for item in result.get("Items", []):
            urgency = item.get("urgency", "").lower()

            if urgency in ("high", "critical"):
                total += 1

        last_key = result.get("LastEvaluatedKey")

        if not last_key:
            break

        scan_kwargs["ExclusiveStartKey"] = last_key

    return total


# --------------------------------------------------
# ADMIN OVERVIEW
# GET /admin/overview
# ADMIN ROLE ONLY
# --------------------------------------------------

def get_admin_overview():
    total_reports = count_items(reports_table)

    pending_reports = count_reports_by_status("pending")
    approved_reports = count_reports_by_status("approved")
    resolved_reports = count_reports_by_status("resolved")

    high_urgency_reports = count_high_urgency_reports()

    total_shelter_requests = count_items(shelter_requests_table)
    total_users = count_items(users_table)
    total_collection_centres = count_items(collection_centres_table)

    return {
        "success": True,
        "message": "Admin overview retrieved successfully",
        "overview": {
            "total_reports": total_reports,
            "pending_reports": pending_reports,
            "approved_reports": approved_reports,
            "resolved_reports": resolved_reports,
            "high_urgency_reports": high_urgency_reports,
            "total_shelter_requests": total_shelter_requests,
            "total_users": total_users,
            "total_collection_centres": total_collection_centres,
        },
    }


# --------------------------------------------------
# ADMIN GET ALL ASSISTANCE REPORTS
# GET /admin/reports
# ADMIN ROLE ONLY
# --------------------------------------------------

def get_all_assistance_reports():
    """
    Retrieve all assistance reports from DynamoDB.
    Handles pagination and sorts newest reports first.
    """

    reports = []
    scan_kwargs = {}

    while True:
        result = reports_table.scan(**scan_kwargs)

        reports.extend(result.get("Items", []))

        last_key = result.get("LastEvaluatedKey")

        if not last_key:
            break

        scan_kwargs["ExclusiveStartKey"] = last_key

    reports.sort(
        key=lambda report: report.get("created_at", ""),
        reverse=True,
    )

    return {
        "success": True,
        "message": "All assistance reports retrieved successfully",
        "total": len(reports),
        "reports": reports,
    }


# --------------------------------------------------
# ADMIN UPDATE REPORT STATUS
# PATCH /admin/reports/{report_id}/status
# ADMIN ROLE ONLY
# --------------------------------------------------

ALLOWED_REPORT_STATUSES = {
    "approved",
    "rejected",
    "resolved",
}


def update_report_status(report_id, body, admin_user):
    """
    Update an assistance report's status.
    Admin-only endpoint.
    """

    if not report_id:
        raise ValueError("Report ID is required")

    status = body.get("status")

    if not isinstance(status, str):
        raise ValueError("Status must be a string")

    status = status.strip().lower()

    if status not in ALLOWED_REPORT_STATUSES:
        raise ValueError(
            "Invalid status. Allowed values: approved, rejected, resolved"
        )

    result = reports_table.get_item(
        Key={
            "report_id": report_id,
        }
    )

    report = result.get("Item")

    if not report:
        return {
            "statusCode": 404,
            "body": {
                "success": False,
                "message": "Assistance report not found",
            },
        }

    updated_at = datetime.now(timezone.utc).isoformat()
    admin_user_id = admin_user.get("user_id", "unknown")

    update_result = reports_table.update_item(
        Key={
            "report_id": report_id,
        },
        UpdateExpression=(
            "SET #status = :status, "
            "#status_updated_at = :updated_at, "
            "#status_updated_by = :admin_id"
        ),
        ExpressionAttributeNames={
            "#status": "status",
            "#status_updated_at": "status_updated_at",
            "#status_updated_by": "status_updated_by",
        },
        ExpressionAttributeValues={
            ":status": status,
            ":updated_at": updated_at,
            ":admin_id": admin_user_id,
        },
        ReturnValues="ALL_NEW",
    )

    updated_report = update_result.get("Attributes", {})

    return {
        "statusCode": 200,
        "body": {
            "success": True,
            "message": "Assistance report status updated successfully",
            "report": updated_report,
        },
    }


# --------------------------------------------------
# ADMIN GET ALL SHELTER REQUESTS
# GET /admin/shelter-requests
# ADMIN ROLE ONLY
# --------------------------------------------------

def get_all_shelter_requests():
    """
    Retrieve all shelter requests from DynamoDB for admin review.
    Handles pagination and sorts newest requests first.
    """

    requests = []
    scan_kwargs = {}

    while True:
        result = shelter_requests_table.scan(**scan_kwargs)
        requests.extend(result.get("Items", []))

        last_key = result.get("LastEvaluatedKey")

        if not last_key:
            break

        scan_kwargs["ExclusiveStartKey"] = last_key

    requests.sort(
        key=lambda item: item.get("created_at", ""),
        reverse=True,
    )

    return {
        "success": True,
        "message": "All shelter requests retrieved successfully",
        "total": len(requests),
        "requests": requests,
    }


# --------------------------------------------------
# ADMIN GET ALL USERS
# GET /admin/users
# ADMIN ROLE ONLY
# --------------------------------------------------

def get_all_users():
    """
    Retrieve all registered users from DynamoDB.

    Handles pagination.
    Excludes password hashes and authentication secrets.
    """

    users = []
    scan_kwargs = {
        "ProjectionExpression": (
            "user_id, #name, email, #role, "
            "is_active, created_at"
        ),
        "ExpressionAttributeNames": {
            "#name": "name",
            "#role": "role",
        },
    }

    while True:
        result = users_table.scan(**scan_kwargs)

        users.extend(result.get("Items", []))

        last_key = result.get("LastEvaluatedKey")

        if not last_key:
            break

        scan_kwargs["ExclusiveStartKey"] = last_key

    users.sort(
        key=lambda user: user.get("created_at", ""),
        reverse=True,
    )

    return {
        "success": True,
        "message": "All registered users retrieved successfully",
        "total": len(users),
        "users": users,
    }


# --------------------------------------------------
# LAMBDA HANDLER
# --------------------------------------------------

def lambda_handler(event, context):

    try:
        path = event.get("path", "").rstrip("/")
        method = event.get("httpMethod", "").upper()

        # CORS preflight
        if method == "OPTIONS":
            return response(200, {
                "success": True,
                "message": "CORS preflight successful",
            })

        # Supported GET endpoints
        if method == "GET":
            if path not in (
                "/admin/overview",
                "/admin/reports",
                "/admin/users",
                "/admin/shelter-requests",
            ):
                return response(404, {
                    "success": False,
                    "message": "Endpoint not found",
                })

        # Supported PATCH endpoint
        elif method == "PATCH":
            if not (
                path.startswith("/admin/reports/")
                and path.endswith("/status")
            ):
                return response(404, {
                    "success": False,
                    "message": "Endpoint not found",
                })

        else:
            return response(405, {
                "success": False,
                "message": "Method not allowed",
            })

        # ADMIN AUTHORIZATION
        admin_user = protect_endpoint(
            headers=event.get("headers", {}),
            allowed_roles=["admin"],
        )

        # GET /admin/overview
        if method == "GET" and path == "/admin/overview":
            overview = get_admin_overview()
            return response(200, overview)

        # GET /admin/reports
        if method == "GET" and path == "/admin/reports":
            reports_data = get_all_assistance_reports()
            return response(200, reports_data)

        # GET /admin/shelter-requests
        if method == "GET" and path == "/admin/shelter-requests":
            requests_data = get_all_shelter_requests()
            return response(200, requests_data)

        # GET /admin/users
        if method == "GET" and path == "/admin/users":
            users_data = get_all_users()
            return response(200, users_data)

        # PATCH /admin/reports/{report_id}/status
        if method == "PATCH":
            report_id = path[
                len("/admin/reports/"):-len("/status")
            ].strip("/")

            if not report_id or "/" in report_id:
                return response(400, {
                    "success": False,
                    "message": "Invalid report ID in URL",
                })

            body = parse_body(event)

            result = update_report_status(
                report_id=report_id,
                body=body,
                admin_user=admin_user,
            )

            return response(
                result["statusCode"],
                result["body"],
            )

        return response(404, {
            "success": False,
            "message": "Admin endpoint not found",
        })

    except PermissionError as exc:
        return response(403, {
            "success": False,
            "message": str(exc),
        })

    except ValueError as exc:
        return response(400, {
            "success": False,
            "message": str(exc),
        })

    except ClientError as exc:
        print(f"[ERROR] AdminFunction DynamoDB error: {exc}", flush=True)

        return response(500, {
            "success": False,
            "message": "Failed to retrieve or update admin data",
        })

    except Exception as exc:
        print(f"[ERROR] AdminFunction: {exc}", flush=True)

        return response(500, {
            "success": False,
            "message": "Internal server error",
        })