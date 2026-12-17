import boto3

test_client = boto3.client(
    "dynamodb",
    endpoint_url="http://localhost:8000",
    region_name="ap-south-1",
    aws_access_key_id="local",
    aws_secret_access_key="local",
)

print("Endpoint:", test_client.meta.endpoint_url)

try:
    test_client.transact_write_items(
        TransactItems=[
            {
                "ConditionCheck": {
                    "TableName": "ShelterRequests",
                    "Key": {
                        "request_id": {"S": "REQ-2001"}
                    },
                    "ConditionExpression": "attribute_exists(request_id)",
                }
            }
        ]
    )

    print("PASS: Fresh client transaction succeeded")

except Exception as error:
    print("FAIL:", repr(error))