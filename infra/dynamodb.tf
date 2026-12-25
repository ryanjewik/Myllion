resource "aws_dynamodb_table" "myllionQuestions" {
    name = "myllionQuestions"
    billing_mode = "PAY_PER_REQUEST"
    hash_key = "id"


    attribute {
      name = "id"
      type = "S"
    }
}

# One item per question in data/questions.json. DynamoDB wants a type on every value:
# S = string, N = number, BOOL = true/false, L = list, M = object.
# A new field in the JSON has to be added here too, or it never reaches the table.
resource "aws_dynamodb_table_item" "questions" {
    for_each = { for q in jsondecode(file("${path.module}/../data/questions.json")) : q.id => q }

    table_name = aws_dynamodb_table.myllionQuestions.name
    hash_key = aws_dynamodb_table.myllionQuestions.hash_key

    item = jsonencode(merge(
      {
        id = { S = each.value.id }
        sort_order = { N = tostring(each.value.sort_order) }
        prompt = { S = each.value.prompt }
        answers = { L = [for a in each.value.answers : { M = merge(
          { text = { S = a.text }, tier = { S = a.tier } },
          # Only some answers have these.
          can(a.aliases) ? { aliases = { L = [for s in a.aliases : { S = s }] } } : {},
          can(a.exact) ? { exact = { BOOL = a.exact } } : {},
          can(a.note) ? { note = { S = a.note } } : {},
        ) }] }
      },
      # Only some questions have these.
      can(each.value.ignore) ? { ignore = { L = [for s in each.value.ignore : { S = s }] } } : {},
      can(each.value.partialNames) ? { partialNames = { BOOL = each.value.partialNames } } : {},
    ))
}
