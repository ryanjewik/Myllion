output "site_url" {
    description = "Where the game is"
    value = "https://${aws_cloudfront_distribution.site.domain_name}"
}

output "bucket_name" {
    description = "Where to upload web/dist/"
    value = aws_s3_bucket.web.bucket
}

output "distribution_id" {
    description = "For clearing CloudFront's cache after an upload"
    value = aws_cloudfront_distribution.site.id
}
