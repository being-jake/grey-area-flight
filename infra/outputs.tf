output "site_url" {
  description = "public https url for grey area flight"
  value       = "https://${aws_cloudfront_distribution.site.domain_name}"
}

output "cloudfront_distribution_id" {
  description = "cloudfront distribution id"
  value       = aws_cloudfront_distribution.site.id
}

output "bucket_name" {
  description = "private s3 origin bucket"
  value       = aws_s3_bucket.site.id
}

output "scores_api_url" {
  description = "public on-demand leaderboard api"
  value       = aws_lambda_function_url.scores_api.function_url
}
