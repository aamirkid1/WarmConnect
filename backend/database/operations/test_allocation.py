
from backend.database.db_client import dynamodb
from backend.database.operations.allocation_service import create_allocation


inventory_table = dynamodb.Table("Inventory")
requests_table = dynamodb.Table("ShelterRequests")
allocations_table = dynamodb.Table("Allocations")


REQUEST_ID = "REQ-2001"
INVENTORY_ID = "INV-4001"
CENTRE_ID = "CTR-3001"

TEST_QUANTITY = 5


def test_atomic_allocation():
    # Read the original inventory
    inventory_before = inventory_table.get_item(
        Key={"inventory_id": INVENTORY_ID}
    )["Item"]

    # Read the original shelter request
    request_before = requests_table.get_item(
        Key={"request_id": REQUEST_ID}
    )["Item"]

    print("\nBefore allocation:")
    print("Available stock:", inventory_before["available_quantity"])
    print("Reserved stock:", inventory_before["reserved_quantity"])
    print("Allocated quantity:", request_before["allocated_quantity"])

    # Execute transaction
    allocation = create_allocation(
        request_id=REQUEST_ID,
        inventory_id=INVENTORY_ID,
        centre_id=CENTRE_ID,
        quantity=TEST_QUANTITY
    )

    # Read updated inventory and request
    inventory_after = inventory_table.get_item(
        Key={"inventory_id": INVENTORY_ID}
    )["Item"]

    request_after = requests_table.get_item(
        Key={"request_id": REQUEST_ID}
    )["Item"]

    # Verify transaction results
    assert (
        inventory_after["available_quantity"]
        == inventory_before["available_quantity"] - TEST_QUANTITY
    )

    assert (
        inventory_after["reserved_quantity"]
        == inventory_before["reserved_quantity"] + TEST_QUANTITY
    )

    assert (
        request_after["allocated_quantity"]
        == request_before["allocated_quantity"] + TEST_QUANTITY
    )

    saved_allocation = allocations_table.get_item(
        Key={"allocation_id": allocation["allocation_id"]}
    )["Item"]

    assert saved_allocation["status"] == "Approved"
    assert saved_allocation["quantity"] == TEST_QUANTITY

    print("\nAfter allocation:")
    print("Available stock:", inventory_after["available_quantity"])
    print("Reserved stock:", inventory_after["reserved_quantity"])
    print("Allocated quantity:", request_after["allocated_quantity"])
    print("Allocation ID:", allocation["allocation_id"])

    print("\nAtomic allocation test PASSED!")


if __name__ == "__main__":
    test_atomic_allocation()
