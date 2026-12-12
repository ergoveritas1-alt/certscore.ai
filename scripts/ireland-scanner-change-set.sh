#!/usr/bin/env bash
set -euo pipefail

repository="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
mode="${1:-}"
region="${2:-}"
stack="${3:-}"
change_set="${4:-}"
shift 4

case "$region" in
  eu-west-1|eu-central-1|us-west-1|eu-west-2|ap-southeast-2|ap-southeast-1) ;;
  *) echo "Unsupported scanner rollout region." >&2; exit 1 ;;
esac
[[ "$stack" =~ ^certscore-ireland-(network|service|proxy|peer|fleet|probe)-[a-z0-9-]+$ ]]
[[ "$change_set" =~ ^[A-Za-z][A-Za-z0-9-]+$ ]]
[[ -z "$(git -C "$repository" status --porcelain)" ]] || { echo "Use the clean, committed rollout worktree." >&2; exit 1; }
aws_cli=(aws --no-cli-pager --region "$region")
account="$("${aws_cli[@]}" sts get-caller-identity --query Account --output text)"
[[ "$account" == "199536052647" ]] || { echo "Unexpected scanner rollout account." >&2; exit 1; }

case "$mode" in
  plan)
    template="${1:-}"
    parameters="${2:-}"
    case "$template" in
      peer-hub|peer-maintenance|peer-return|peer-fleet|peer-probe|private-service|interface-link|regional-proxy|ireland-peer|california-return|california-proxy-listener|fleet|egress-probe|owned-fixture|discovery-access) ;;
      *) echo "Use a checked-in scanner rollout template." >&2; exit 1 ;;
    esac
    capability=()
    case "$template" in
      peer-probe|peer-maintenance|egress-probe|owned-fixture) capability=(--capabilities CAPABILITY_IAM) ;;
      peer-hub|peer-fleet|fleet|discovery-access) capability=(--capabilities CAPABILITY_NAMED_IAM) ;;
    esac
    if [[ "$template" == peer-* ]]; then
      if [[ "$template" != peer-return && "$region" != eu-west-1 ]]; then exit 1; fi
      generated=$(mktemp)
      trap 'rm -f "$generated"' EXIT
      node "$repository/scripts/ireland-peer-template.mjs" "$template" > "$generated"
      template="$generated"
    else
      template="$repository/infra/aws/ireland-scanner/$template.json"
    fi
    [[ -f "$template" && -f "$parameters" ]]
    if description="$("${aws_cli[@]}" cloudformation describe-stacks --stack-name "$stack" --output json 2>&1)"; then
      if jq -e '.Stacks[0].StackStatus == "REVIEW_IN_PROGRESS"' >/dev/null <<<"$description"; then
        change_type=CREATE
      else
        change_type=UPDATE
      fi
    elif [[ "$description" == *"does not exist"* ]]; then
      change_type=CREATE
    else
      printf '%s\n' "$description" >&2
      exit 1
    fi
    "${aws_cli[@]}" cloudformation create-change-set --stack-name "$stack" --change-set-name "$change_set" \
      --change-set-type "$change_type" --template-body "file://$template" --parameters "file://$parameters" ${capability[@]+"${capability[@]}"} \
      --description "CertScore.ai Ireland scanner $(git -C "$repository" rev-parse HEAD)" >/dev/null
    if ! "${aws_cli[@]}" cloudformation wait change-set-create-complete --stack-name "$stack" --change-set-name "$change_set"; then
      "${aws_cli[@]}" cloudformation describe-change-set --stack-name "$stack" --change-set-name "$change_set" --query '{Status:Status,Reason:StatusReason}' >&2
      exit 1
    fi
    "${aws_cli[@]}" cloudformation describe-change-set --stack-name "$stack" --change-set-name "$change_set" --include-property-values \
      --query '{Status:Status,Changes:Changes[].ResourceChange.{Action:Action,Resource:LogicalResourceId,Type:ResourceType,Replacement:Replacement}}' --output json
    ;;
  apply)
    description="$("${aws_cli[@]}" cloudformation describe-change-set --stack-name "$stack" --change-set-name "$change_set" --include-property-values --output json)"
    expected_source="CertScore.ai Ireland scanner $(git -C "$repository" rev-parse HEAD)"
    if ! jq -e --arg source "$expected_source" '
      .Status == "CREATE_COMPLETE" and .ExecutionStatus == "AVAILABLE" and .Description == $source and
      (.Changes | length > 0) and
      all(.Changes[].ResourceChange; .Action == "Add" or (.Action == "Modify" and .Replacement == "False"))
    ' >/dev/null <<<"$description"; then
      echo "The change set must match this commit and contain only additions or replacement-free updates." >&2
      exit 1
    fi
    "${aws_cli[@]}" cloudformation execute-change-set --stack-name "$stack" --change-set-name "$change_set"
    ;;
  *)
    echo "Usage: ireland-scanner-change-set.sh plan REGION STACK CHANGE_SET TEMPLATE PARAMETERS_FILE" >&2
    echo "Usage: ireland-scanner-change-set.sh apply REGION STACK CHANGE_SET" >&2
    exit 1
    ;;
esac
