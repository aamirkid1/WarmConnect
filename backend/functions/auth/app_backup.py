
import json

from backend.auth.auth_service import register_user, login_user


def response(status_code, body):
    return {
        "statusCode": status_code,
        "headers": {
            "Content-Type": "application/json",
            "Access-Control-Allow-Origin": "http://localhost:3000",
            "Access-Control-Allow-Headers": "Content-Type,Authorization",
            "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
        },
        "body": json.dumps(body),
    }


def lambda_handler(event, context):
    try:
        path = event.get("path", "")
        method = event.get("httpMethod", "")

        if method != "POST":
            return response(405, {
                "success": False,
                "message": "Method not allowed",
            })

        body = json.loads(event.get("body") or "{}")

        if path.endswith("/register"):
            user = register_user(
                name=body.get("name", ""),
                email=body.get("email", ""),
                password=body.get("password", ""),
                role=body.get("role", ""),
            )

            return response(201, {
                "success": True,
                "message": "Registration successful",
                "user": user,
            })

        if path.endswith("/login"):
            result = login_user(
                email=body.get("email", ""),
                password=body.get("password", ""),
            )

            return response(200, {
                "success": True,
                "message": "Login successful",
                **result,
            })

        return response(404, {
            "success": False,
            "message": "Endpoint not found",
        })

    except ValueError as exc:
        return response(400, {
            "success": False,
            "message": str(exc),
        })

    except Exception:
        return response(500, {
            "success": False,
            "message": "Internal server error",
        })
