from backend.database.repositories import (
    list_available_deliveries,
    list_deliveries_by_volunteer,
    claim_delivery as claim_delivery_record,
    release_delivery as release_delivery_record,
    update_delivery_status as update_delivery_status_record,
)


ALLOWED_TRANSITIONS = {
    "picked_up": ("claimed", "picked_up"),
    "in_transit": ("picked_up", "in_transit"),
    "delivered": ("in_transit", "delivered"),
}


def get_available_deliveries():
    return list_available_deliveries()


def get_my_deliveries(volunteer_id):
    if not volunteer_id:
        raise ValueError("Volunteer ID is required")

    return list_deliveries_by_volunteer(volunteer_id)


def claim_volunteer_delivery(delivery_id, volunteer_id):
    if not delivery_id:
        raise ValueError("Delivery ID is required")

    if not volunteer_id:
        raise ValueError("Volunteer ID is required")

    return claim_delivery_record(delivery_id, volunteer_id)


def release_volunteer_delivery(delivery_id, volunteer_id):
    if not delivery_id:
        raise ValueError("Delivery ID is required")

    if not volunteer_id:
        raise ValueError("Volunteer ID is required")

    return release_delivery_record(delivery_id, volunteer_id)


def update_volunteer_delivery_status(delivery_id, volunteer_id, new_status):
    if not delivery_id:
        raise ValueError("Delivery ID is required")

    if not volunteer_id:
        raise ValueError("Volunteer ID is required")

    if new_status not in ALLOWED_TRANSITIONS:
        raise ValueError("Invalid delivery status transition")

    current_status, _ = ALLOWED_TRANSITIONS[new_status]

    return update_delivery_status_record(
        delivery_id,
        volunteer_id,
        current_status,
        new_status
    )
