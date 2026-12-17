
import os
import boto3

DYNAMODB_ENDPOINT = os.getenv(
    "DYNAMODB_ENDPOINT",
    "http://localhost:8000",
)

dynamodb = boto3.resource(
    "dynamodb",
    endpoint_url=DYNAMODB_ENDPOINT,
    region_name="ap-south-1",
    aws_access_key_id="local",
    aws_secret_access_key="local",
)

client = dynamodb.meta.client


def check_connection():
    response = client.list_tables()

    print("WarmConnect DynamoDB connected successfully!")
    print("Endpoint:", DYNAMODB_ENDPOINT)
    print("Existing tables:", response["TableNames"])


if __name__ == "__main__":
    check_connection()
