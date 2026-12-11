#!/usr/bin/env bash
set -euo pipefail
repository="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
[[ -z "$(git -C "$repository" status --porcelain)" ]]
name="${1:-}"
case "$name" in
  de) remote_region=eu-central-1 ;;
  control) remote_region=us-west-1 ;;
  *) echo "Specify de or control." >&2; exit 1 ;;
esac
[[ "$(aws --no-cli-pager --region eu-west-1 sts get-caller-identity --query Account --output text)" == "199536052647" ]]
service_id="$(aws --no-cli-pager --region "$remote_region" cloudformation describe-stacks \
  --stack-name "certscore-ireland-service-$name" --query 'Stacks[0].Outputs[?OutputKey==`ServiceId`].OutputValue|[0]' --output text)"
endpoint_id="$(aws --no-cli-pager --region eu-west-1 cloudformation describe-stack-resource \
  --stack-name "certscore-ireland-network-$name" --logical-resource-id Endpoint --query 'StackResourceDetail.PhysicalResourceId' --output text)"
[[ "$service_id" =~ ^vpce-svc-[a-f0-9]+$ && "$endpoint_id" =~ ^vpce-[a-f0-9]+$ ]]
connection="$(aws --no-cli-pager --region "$remote_region" ec2 describe-vpc-endpoint-connections \
  --filters "Name=service-id,Values=$service_id" "Name=vpc-endpoint-id,Values=$endpoint_id" --output json)"
jq -e --arg service "$service_id" --arg endpoint "$endpoint_id" '
  (.VpcEndpointConnections | length == 1) and
  (.VpcEndpointConnections[0] |
    .ServiceId == $service and .VpcEndpointId == $endpoint and
    .VpcEndpointOwner == "199536052647" and .VpcEndpointState == "pendingAcceptance")
' >/dev/null <<<"$connection"
aws --no-cli-pager --region "$remote_region" ec2 accept-vpc-endpoint-connections \
  --service-id "$service_id" --vpc-endpoint-ids "$endpoint_id" --query Unsuccessful --output json | jq -e 'length == 0'
