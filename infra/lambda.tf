locals {
    function_name = "myllion_app"
}

# 1. Zip api/, without the files only used on your computer.
data "archive_file" "api" {
    type = "zip"
    source_dir = "${path.module}/../api"
    output_path = "${path.module}/build/api.zip"
    excludes = [
      "tests/**",
      "local.py",
      "pyproject.toml",
      "requirements-dev.txt",
      "**/__pycache__/**",
      ".pytest_cache/**",
      ".ruff_cache/**",
      ".venv/**",
    ]
}

# 2. The role the Lambda runs as. This policy only says who may use the role.
data "aws_iam_policy_document" "lambda_trust" {
    statement {
      actions = ["sts:AssumeRole"]
      principals {
        type = "Service"
        identifiers = ["lambda.amazonaws.com"]
      }
    }
}

resource "aws_iam_role" "lambda" {
    name = local.function_name
    assume_role_policy = data.aws_iam_policy_document.lambda_trust.json
}

# 4. What the role is allowed to do.
data "aws_iam_policy_document" "lambda_permissions" {
    statement {
      actions = ["dynamodb:Scan"]
      resources = [aws_dynamodb_table.myllionQuestions.arn]
    }
}

resource "aws_iam_role_policy" "lambda" {
    name = "readQuestions"
    role = aws_iam_role.lambda.id
    policy = data.aws_iam_policy_document.lambda_permissions.json
}


resource "aws_lambda_function" "python_app" {
    filename = data.archive_file.api.output_path
    function_name = local.function_name
    role = aws_iam_role.lambda.arn
    handler = "handler.handler"
    code_sha256 = data.archive_file.api.output_base64sha256

    runtime = "python3.13"
    memory_size = 512
    timeout = 10

    environment {
        variables = {
            TABLE_NAME       = aws_dynamodb_table.myllionQuestions.name
            QUESTIONS_SOURCE = filesha256("${path.module}/../data/questions.json")
        }
    }
    depends_on = [ aws_dynamodb_table_item.questions, aws_iam_role_policy.lambda ]
}


# The address CloudFront calls. AWS_IAM means AWS rejects any request that isn't signed.
resource "aws_lambda_function_url" "lambda_url" {
    function_name = aws_lambda_function.python_app.function_name
    authorization_type = "AWS_IAM"
}
