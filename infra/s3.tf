# Holds the built website (web/dist/). Private: only CloudFront will be allowed to read it.
resource "aws_s3_bucket" "web" {
    bucket_prefix = "myllion-web-"
    force_destroy = true # the site can always be rebuilt, so destroying it with files inside is fine
}

resource "aws_s3_bucket_public_access_block" "web" {
    bucket = aws_s3_bucket.web.id
    block_public_acls = true
    block_public_policy = true
    ignore_public_acls = true
    restrict_public_buckets = true
}
