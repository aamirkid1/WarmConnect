
import boto3

dynamodb = boto3.resource(
    "dynamodb",
    endpoint_url="http://localhost:8000",
    region_name="ap-south-1",
    aws_access_key_id="local",
    aws_secret_access_key="local",
)

TABLES = [
    "Users",
    "AssistanceReports",
    "ShelterRequests",
    "CollectionCentres",
    "Inventory",
    "Allocations",
    "Deliveries",
]


def verify_database():
    print("\n========== WARMCONNECT DATABASE VERIFICATION ==========\n")

    for table_name in TABLES:
        table = dynamodb.Table(table_name)
        response = table.scan()

        print(f"Table: {table_name}")
        print(f"Stored records: {response['Count']}")

        for item in response["Items"]:
            print(f"  - {item}")

        print("-" * 55)

    print("\nDatabase verification completed!")


if __name__ == "__main__":
    verify_database()
