# The public address of the site. /api/* goes to the Lambda, everything else to the S3 bucket.

# Ready-made policies from AWS.
data "aws_cloudfront_cache_policy" "optimized" {
    name = "Managed-CachingOptimized"
}

data "aws_cloudfront_cache_policy" "disabled" {
    name = "Managed-CachingDisabled"
}

# Forwards everything except the Host header. Lambda checks the signature against its own hostname,
# so passing on the browser's Host would make every request fail.
data "aws_cloudfront_origin_request_policy" "all_except_host" {
    name = "Managed-AllViewerExceptHostHeader"
}

# How CloudFront signs its requests, so S3 and Lambda can tell they come from it.
resource "aws_cloudfront_origin_access_control" "web" {
    name = "myllion-web"
    origin_access_control_origin_type = "s3"
    signing_behavior = "always"
    signing_protocol = "sigv4"
}

resource "aws_cloudfront_origin_access_control" "api" {
    name = "myllion-api"
    origin_access_control_origin_type = "lambda"
    signing_behavior = "always"
    signing_protocol = "sigv4"
}

resource "aws_cloudfront_distribution" "site" {
    enabled = true
    comment = "Myllion.io"
    default_root_object = "index.html"

    origin {
      origin_id = "web"
      domain_name = aws_s3_bucket.web.bucket_regional_domain_name
      origin_access_control_id = aws_cloudfront_origin_access_control.web.id
    }

    origin {
      origin_id = "api"
      # Only the hostname: "https://abc.lambda-url.us-east-1.on.aws/" without the https:// and the last slash.
      domain_name = trimsuffix(trimprefix(aws_lambda_function_url.lambda_url.function_url, "https://"), "/")
      origin_access_control_id = aws_cloudfront_origin_access_control.api.id

      custom_origin_config {
        http_port = 80
        https_port = 443
        origin_protocol_policy = "https-only"
        origin_ssl_protocols = ["TLSv1.2"]
      }
    }

    # The website.
    default_cache_behavior {
      target_origin_id = "web"
      viewer_protocol_policy = "redirect-to-https"
      allowed_methods = ["GET", "HEAD"]
      cached_methods = ["GET", "HEAD"]
      cache_policy_id = data.aws_cloudfront_cache_policy.optimized.id
      compress = true
    }

    # The API. Never cached.
    ordered_cache_behavior {
      path_pattern = "/api/*"
      target_origin_id = "api"
      viewer_protocol_policy = "redirect-to-https"
      # Only GET and POST are used, but CloudFront has no smaller set that includes POST.
      allowed_methods = ["GET", "HEAD", "OPTIONS", "PUT", "POST", "PATCH", "DELETE"]
      cached_methods = ["GET", "HEAD"]
      cache_policy_id = data.aws_cloudfront_cache_policy.disabled.id
      origin_request_policy_id = data.aws_cloudfront_origin_request_policy.all_except_host.id
    }

    restrictions {
      geo_restriction {
        restriction_type = "none"
      }
    }

    # The free dxxxx.cloudfront.net address.
    viewer_certificate {
      cloudfront_default_certificate = true
    }
}

# Lets this distribution, and nothing else, read the website files.
data "aws_iam_policy_document" "web_read" {
    statement {
      actions = ["s3:GetObject"]
      resources = ["${aws_s3_bucket.web.arn}/*"]
      principals {
        type = "Service"
        identifiers = ["cloudfront.amazonaws.com"]
      }
      condition {
        test = "StringEquals"
        variable = "AWS:SourceArn"
        values = [aws_cloudfront_distribution.site.arn]
      }
    }
}

resource "aws_s3_bucket_policy" "web" {
    bucket = aws_s3_bucket.web.id
    policy = data.aws_iam_policy_document.web_read.json
}

# Lets this distribution call the Lambda. AWS needs both permissions for a function URL.
resource "aws_lambda_permission" "cloudfront" {
    for_each = toset(["lambda:InvokeFunctionUrl", "lambda:InvokeFunction"])

    action = each.value
    function_name = aws_lambda_function.python_app.function_name
    principal = "cloudfront.amazonaws.com"
    source_arn = aws_cloudfront_distribution.site.arn
}
