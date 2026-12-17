
from backend.database.repositories import (
    get_user,
    get_user_role,
    get_assistance_report,
    list_reports_by_reporter,
    get_shelter_request,
    list_requests_by_shelter,
    get_inventory_item,
    list_inventory_by_centre,
    get_allocation,
    list_allocations_by_request,
    get_delivery,
    list_deliveries_by_volunteer,
)


def test_users():
    user = get_user("USR-ADMIN-001")
    assert user is not None
    assert get_user_role("USR-ADMIN-001") == "admin"
    print("Users: PASS")


def test_reports():
    report = get_assistance_report("REP-1001")
    assert report is not None

    reports = list_reports_by_reporter("USR-REPORTER-001")
    assert len(reports) >= 1
    print("Assistance reports: PASS")


def test_shelter_requests():
    request = get_shelter_request("REQ-2001")
    assert request is not None

    requests = list_requests_by_shelter("USR-SHELTER-001")
    assert len(requests) >= 1
    print("Shelter requests: PASS")


def test_inventory():
    item = get_inventory_item("INV-4001")
    assert item is not None

    inventory = list_inventory_by_centre("CTR-3001")
    assert len(inventory) >= 1
    print("Inventory: PASS")


def test_allocations():
    allocation = get_allocation("ALC-5001")
    assert allocation is not None

    allocations = list_allocations_by_request("REQ-2001")
    assert len(allocations) >= 1
    print("Allocations: PASS")


def test_deliveries():
    delivery = get_delivery("DLV-6001")
    assert delivery is not None

    deliveries = list_deliveries_by_volunteer("USR-VOLUNTEER-001")
    assert len(deliveries) >= 1
    print("Deliveries: PASS")


if __name__ == "__main__":
    test_users()
    test_reports()
    test_shelter_requests()
    test_inventory()
    test_allocations()
    test_deliveries()

    print("\nAll repository tests passed!")
