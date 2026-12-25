"""Gives the tests a pretend DynamoDB (moto) holding data/questions.json. Nothing reaches AWS."""

import json
import os
from pathlib import Path

import boto3
from moto import mock_aws

# Must happen before lib.db and lib.questions are imported, as they read the table right away.
os.environ |= {
    "TABLE_NAME": "test-questions",
    "AWS_DEFAULT_REGION": "us-east-1",
    "AWS_ACCESS_KEY_ID": "testing",
    "AWS_SECRET_ACCESS_KEY": "testing",
}
mock_aws().start()
table = boto3.resource("dynamodb").create_table(
    TableName="test-questions",
    BillingMode="PAY_PER_REQUEST",
    KeySchema=[{"AttributeName": "id", "KeyType": "HASH"}],
    AttributeDefinitions=[{"AttributeName": "id", "AttributeType": "S"}],
)
for question in json.loads(
    (Path(__file__).parents[2] / "data" / "questions.json").read_text(encoding="utf-8")
):
    table.put_item(Item=question)
