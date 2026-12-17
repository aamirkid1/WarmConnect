
import boto3
from botocore.exceptions import ClientError

DYNAMODB_ENDPOINT = "http://localhost:8000"

dynamodb = boto3.resource(
    "dynamodb",
    endpoint_url=DYNAMODB_ENDPOINT,
    region_name="ap-south-1",
    aws_access_key_id="local",
    aws_secret_access_key="local",
)

# Common table settings for DynamoDB Local
TABLE_SETTINGS = {
    "BillingMode": "PAY_PER_REQUEST",
}

TABLES = [
    {
        "TableName": "Users",
        "KeySchema": [
            {"AttributeName": "user_id", "KeyType": "HASH"},
        ],
        "AttributeDefinitions": [
            {"AttributeName": "user_id", "AttributeType": "S"},
        ],
    },
    {
        "TableName": "AssistanceReports",
        "KeySchema": [
            {"AttributeName": "report_id", "KeyType": "HASH"},
        ],
        "AttributeDefinitions": [
            {"AttributeName": "report_id", "AttributeType": "S"},
            {"AttributeName": "reporter_id", "AttributeType": "S"},
            {"AttributeName": "created_at", "AttributeType": "S"},
        ],
        "GlobalSecondaryIndexes": [
            {
                "IndexName": "ReporterReportsIndex",
                "KeySchema": [
                    {"AttributeName": "reporter_id", "KeyType": "HASH"},
                    {"AttributeName": "created_at", "KeyType": "RANGE"},
                ],
                "Projection": {"ProjectionType": "ALL"},
            },
        ],
    },
    {
        "TableName": "ShelterRequests",
        "KeySchema": [
            {"AttributeName": "request_id", "KeyType": "HASH"},
        ],
        "AttributeDefinitions": [
            {"AttributeName": "request_id", "AttributeType": "S"},
            {"AttributeName": "shelter_id", "AttributeType": "S"},
            {"AttributeName": "created_at", "AttributeType": "S"},
        ],
        "GlobalSecondaryIndexes": [
            {
                "IndexName": "ShelterRequestsIndex",
                "KeySchema": [
                    {"AttributeName": "shelter_id", "KeyType": "HASH"},
                    {"AttributeName": "created_at", "KeyType": "RANGE"},
                ],
                "Projection": {"ProjectionType": "ALL"},
            },
        ],
    },
    {
        "TableName": "CollectionCentres",
        "KeySchema": [
            {"AttributeName": "centre_id", "KeyType": "HASH"},
        ],
        "AttributeDefinitions": [
            {"AttributeName": "centre_id", "AttributeType": "S"},
        ],
    },
    {
        "TableName": "Inventory",
        "KeySchema": [
            {"AttributeName": "inventory_id", "KeyType": "HASH"},
        ],
        "AttributeDefinitions": [
            {"AttributeName": "inventory_id", "AttributeType": "S"},
            {"AttributeName": "centre_id", "AttributeType": "S"},
            {"AttributeName": "item_name", "AttributeType": "S"},
        ],
        "GlobalSecondaryIndexes": [
            {
                "IndexName": "CentreInventoryIndex",
                "KeySchema": [
                    {"AttributeName": "centre_id", "KeyType": "HASH"},
                    {"AttributeName": "item_name", "KeyType": "RANGE"},
                ],
                "Projection": {"ProjectionType": "ALL"},
            },
        ],
    },
    {
        "TableName": "Allocations",
        "KeySchema": [
            {"AttributeName": "allocation_id", "KeyType": "HASH"},
        ],
        "AttributeDefinitions": [
            {"AttributeName": "allocation_id", "AttributeType": "S"},
            {"AttributeName": "request_id", "AttributeType": "S"},
            {"AttributeName": "created_at", "AttributeType": "S"},
        ],
        "GlobalSecondaryIndexes": [
            {
                "IndexName": "RequestAllocationsIndex",
                "KeySchema": [
                    {"AttributeName": "request_id", "KeyType": "HASH"},
                    {"AttributeName": "created_at", "KeyType": "RANGE"},
                ],
                "Projection": {"ProjectionType": "ALL"},
            },
        ],
    },
    {
        "TableName": "Deliveries",
        "KeySchema": [
            {"AttributeName": "delivery_id", "KeyType": "HASH"},
        ],
        "AttributeDefinitions": [
            {"AttributeName": "delivery_id", "AttributeType": "S"},
            {"AttributeName": "volunteer_id", "AttributeType": "S"},
            {"AttributeName": "created_at", "AttributeType": "S"},
        ],
        "GlobalSecondaryIndexes": [
            {
                "IndexName": "VolunteerDeliveriesIndex",
                "KeySchema": [
                    {"AttributeName": "volunteer_id", "KeyType": "HASH"},
                    {"AttributeName": "created_at", "KeyType": "RANGE"},
                ],
                "Projection": {"ProjectionType": "ALL"},
            },
        ],
    },
]


def create_tables():
    existing_tables = set(dynamodb.meta.client.list_tables()["TableNames"])

    for table_config in TABLES:
        table_name = table_config["TableName"]

        if table_name in existing_tables:
            print(f"Already exists: {table_name}")
            continue

        config = {
            **table_config,
            **TABLE_SETTINGS,
        }

        try:
            table = dynamodb.create_table(**config)
            table.wait_until_exists()
            print(f"Created: {table_name}")

        except ClientError as error:
            print(f"Failed to create {table_name}: {error}")
            raise

    print("\nWarmConnect database setup completed!")
    print("Tables:", dynamodb.meta.client.list_tables()["TableNames"])


if __name__ == "__main__":
    create_tables()
