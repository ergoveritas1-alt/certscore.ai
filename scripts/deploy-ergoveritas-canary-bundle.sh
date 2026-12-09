#!/usr/bin/env bash
set -euo pipefail

repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
source_root="${repo_root}/infra/aws/ergoveritas-canary/.well-known/certscore-canary"
expected_account="199536052647"
aws_region="us-west-1"
bucket="ergoveritas-com-static-199536052647"
distribution_id="E3334DYFHSC1PR"
apply=false
sentinels_only=false
cross_page_reject_only=false
klaro_only=false
klaro_dirty_only=false
klaro_withdrawal_only=false
klaro_retained_withdrawal_only=false
klaro_cmp_details_only=false
audit_read_only=false
audit_journeys_only=false
audit_dirty_matomo_only=false
for arg in "$@"; do
  case "${arg}" in
    --apply) apply=true ;;
    --sentinels-only) sentinels_only=true ;;
    --cross-page-reject-only) cross_page_reject_only=true ;;
    --cross-page-reject-klaro-only) klaro_only=true ;;
    --cross-page-reject-klaro-dirty-only) klaro_dirty_only=true ;;
    --klaro-dirty-withdrawal-only) klaro_dirty_only=true; klaro_withdrawal_only=true ;;
    --klaro-dirty-retained-withdrawal-only) klaro_dirty_only=true; klaro_retained_withdrawal_only=true ;;
    --klaro-cmp-details-only) klaro_cmp_details_only=true ;;
    --audit-read-only-only) audit_read_only=true ;;
    --audit-journeys-only) audit_read_only=true; audit_journeys_only=true ;;
    --audit-dirty-matomo-only) audit_read_only=true; audit_dirty_matomo_only=true ;;
    *) echo "Usage: $0 [--apply] [--sentinels-only | --cross-page-reject-only | --cross-page-reject-klaro-only | --cross-page-reject-klaro-dirty-only | --klaro-dirty-withdrawal-only | --klaro-dirty-retained-withdrawal-only | --klaro-cmp-details-only | --audit-read-only-only | --audit-journeys-only | --audit-dirty-matomo-only]" >&2; exit 1 ;;
  esac
done
scope_count=0
for scope in "${sentinels_only}" "${cross_page_reject_only}" "${klaro_only}" "${klaro_dirty_only}" "${klaro_cmp_details_only}" "${audit_read_only}"; do
  if [[ "${scope}" == true ]]; then scope_count=$((scope_count + 1)); fi
done
if [[ "${scope_count}" -gt 1 ]]; then
  echo "Select one publication scope." >&2
  exit 1
fi
if [[ "${audit_journeys_only}" == true && "${audit_dirty_matomo_only}" == true ]]; then
  echo "Select one audit update scope." >&2
  exit 1
fi
if [[ "${klaro_withdrawal_only}" == true && "${klaro_retained_withdrawal_only}" == true ]]; then
  echo "Select one withdrawal publication scope." >&2
  exit 1
fi
if [[ "${cross_page_reject_only}" == true ]]; then
  for name in journey.js analytics.json reject.html dirty.html clean.html; do
    [[ -f "${source_root}/cross-page-reject-v1/${name}" ]] || { echo "Missing canary asset ${name}" >&2; exit 1; }
  done
fi
immutable_scope=false
if [[ "${cross_page_reject_only}" == true || "${klaro_only}" == true || "${klaro_dirty_only}" == true || "${klaro_cmp_details_only}" == true || "${audit_read_only}" == true ]]; then immutable_scope=true; fi
if [[ "${klaro_only}" == true || "${klaro_dirty_only}" == true || "${klaro_cmp_details_only}" == true ]]; then
  klaro_dir="cross-page-reject-klaro-v1"
  staging_root="$(mktemp -d)"
  trap 'rm -rf "${staging_root}"' EXIT
  render_mode=--render
  if [[ "${klaro_dirty_only}" == true ]]; then render_mode=--render-dirty-live; fi
  if [[ "${klaro_withdrawal_only}" == true ]]; then render_mode=--render-dirty-withdrawal-live; fi
  if [[ "${klaro_retained_withdrawal_only}" == true ]]; then render_mode=--render-dirty-retained-withdrawal-live; fi
  if [[ "${klaro_cmp_details_only}" == true ]]; then render_mode=--render-cmp-details-live; fi
  node "${source_root}/${klaro_dir}/serve.mjs" "${render_mode}" "${staging_root}/${klaro_dir}"
  source_root="${staging_root}"
fi

selected_sources() {
  if [[ "${audit_read_only}" == true ]]; then
    local audit_root="${source_root}/cross-page-reject-klaro-audit-v1"
    local name
    if [[ "${audit_dirty_matomo_only}" == true ]]; then
      for name in matomo.php dirty-fixture-v2.js dirty.html; do
        printf '%s\n' "${audit_root}/${name}"
      done
      return
    fi
    if [[ "${audit_journeys_only}" == true ]]; then
      for name in journey.js dirty.html clean.html starter.html; do
        printf '%s\n' "${audit_root}/${name}"
      done
      return
    fi
    for name in LICENSE.txt klaro-0.7.21.js journey.js dirty-fixture-v2.js analytics.json dirty-replay.json matomo.php \
      selection-analytics-pageview.json selection-analytics-engagement.json selection-advertising-impression.json \
      availability.svg privacy-policy.html local-form-privacy.html reject.html dirty.html clean.html starter.html; do
      printf '%s\n' "${audit_root}/${name}"
    done
  elif [[ "${klaro_cmp_details_only}" == true ]]; then
    printf '%s\n' "${source_root}/${klaro_dir}/cmp-details-v1.js" "${source_root}/${klaro_dir}/cmp-details-policy-v1.html" "${source_root}/${klaro_dir}/cmp-details-v1.html"
  elif [[ "${klaro_retained_withdrawal_only}" == true ]]; then
    printf '%s\n' "${source_root}/${klaro_dir}/dirty-retained-withdrawal-v1.js" "${source_root}/${klaro_dir}/dirty.html"
  elif [[ "${klaro_withdrawal_only}" == true ]]; then
    printf '%s\n' "${source_root}/${klaro_dir}/withdrawal-fixture-v1.js" "${source_root}/${klaro_dir}/dirty.html"
  elif [[ "${klaro_dirty_only}" == true ]]; then
    for name in dirty-fixture-v2.js dirty-replay.json dirty.html; do
      printf '%s\n' "${source_root}/${klaro_dir}/${name}"
    done
  elif [[ "${klaro_only}" == true ]]; then
    for name in klaro-0.7.21.js LICENSE.txt analytics.json journey.js dirty.html clean.html reject.html runtime-transport.html multilingual-rtl.html; do
      printf '%s\n' "${source_root}/${klaro_dir}/${name}"
    done
  elif [[ "${cross_page_reject_only}" == true ]]; then
    for name in journey.js analytics.json reject.html dirty.html clean.html; do
      printf '%s\n' "${source_root}/cross-page-reject-v1/${name}"
    done
  elif [[ "${sentinels_only}" == true ]]; then
    printf '%s\n' "${source_root}/manifest.json" "${source_root}"/sentinels/*.html
  else
    find "${source_root}" \( -path "${source_root}/cross-page-reject-klaro-v1" -o -path "${source_root}/cross-page-reject-klaro-audit-v1" \) -prune -o -type f -print
  fi
}

upload_sources() {
  if [[ "${immutable_scope}" == true ]]; then
    selected_sources
  else
    selected_sources | sort
  fi
}

if [[ "${apply}" != true ]]; then
  echo "Dry run: would publish the selected ErgoVeritas canary files to /.well-known/certscore-canary/."
  selected_sources | sort
  exit 0
fi

actual_account="$(aws sts get-caller-identity --query Account --output text)"
[[ "${actual_account}" == "${expected_account}" ]] || { echo "Refusing account ${actual_account}; expected ${expected_account}." >&2; exit 1; }

bucket_region="$(aws s3api get-bucket-location --bucket "${bucket}" --query 'LocationConstraint' --output text)"
[[ "${bucket_region}" == "${aws_region}" ]] || { echo "Refusing bucket region ${bucket_region}; expected ${aws_region}." >&2; exit 1; }

distribution_origin="$(aws cloudfront get-distribution --id "${distribution_id}" --query 'Distribution.DistributionConfig.Origins.Items[0].DomainName' --output text)"
expected_origin="${bucket}.s3.${aws_region}.amazonaws.com"
[[ "${distribution_origin}" == "${expected_origin}" ]] || { echo "Refusing origin ${distribution_origin}; expected ${expected_origin}." >&2; exit 1; }

if [[ "${klaro_dirty_only}" == true ]]; then
  bucket_versioning="$(aws s3api get-bucket-versioning --bucket "${bucket}" --expected-bucket-owner "${expected_account}" --query Status --output text)"
  [[ "${bucket_versioning}" == "Enabled" ]] || { echo "A_dirty replacement requires an enabled rollback version." >&2; exit 1; }
  dirty_key=".well-known/certscore-canary/${klaro_dir}/dirty.html"
  read -r dirty_etag dirty_version < <(aws s3api head-object --bucket "${bucket}" --expected-bucket-owner "${expected_account}" \
    --key "${dirty_key}" --query '[ETag, VersionId]' --output text)
  [[ -n "${dirty_etag}" && -n "${dirty_version}" && "${dirty_version}" != "None" && "${dirty_version}" != "null" ]] ||
    { echo "A_dirty rollback version is unavailable." >&2; exit 1; }
  echo "A_dirty previous S3 version ${dirty_version}"
fi

if [[ "${audit_journeys_only}" == true || "${audit_dirty_matomo_only}" == true ]]; then
  bucket_versioning="$(aws s3api get-bucket-versioning --bucket "${bucket}" --expected-bucket-owner "${expected_account}" --query Status --output text)"
  [[ "${bucket_versioning}" == "Enabled" ]] || { echo "Audit journey updates require rollback versions." >&2; exit 1; }
fi

invalidation_paths=()
while IFS= read -r source_path; do
  relative="${source_path#${source_root}/}"
  key=".well-known/certscore-canary/${relative}"
  case "${source_path}" in
    *.html|*.htm) content_type="text/html" ;;
    *.js) content_type="application/javascript" ;;
    *.css) content_type="text/css" ;;
    *.json) content_type="application/json" ;;
    */cross-page-reject-klaro-audit-v1/matomo.php) content_type="application/json" ;;
    *.svg) content_type="image/svg+xml" ;;
    *.txt) content_type="text/plain" ;;
    *) content_type="application/octet-stream" ;;
  esac
  source_sha256="$(shasum -a 256 "${source_path}" | awk '{print $1}')"
  put_options=()
  if [[ "${immutable_scope}" == true ]]; then
    put_options=(--expected-bucket-owner "${expected_account}" --if-none-match '*')
  fi
  if [[ "${klaro_dirty_only}" == true && "${key}" == "${dirty_key}" ]]; then
    put_options=(--expected-bucket-owner "${expected_account}" --if-match "${dirty_etag}")
  fi
  if [[ "${audit_journeys_only}" == true || ( "${audit_dirty_matomo_only}" == true && "${source_path##*/}" != matomo.php ) ]]; then
    read -r current_etag current_version < <(aws s3api head-object --bucket "${bucket}" --expected-bucket-owner "${expected_account}" \
      --key "${key}" --query '[ETag, VersionId]' --output text)
    [[ -n "${current_etag}" && -n "${current_version}" && "${current_version}" != "None" && "${current_version}" != "null" ]] ||
      { echo "Rollback version unavailable for ${key}." >&2; exit 1; }
    echo "Prior audit journey version ${key} ${current_version}"
    put_options=(--expected-bucket-owner "${expected_account}" --if-match "${current_etag}")
  fi
  if ! upload_result="$(aws s3api put-object --region "${aws_region}" --bucket "${bucket}" --key "${key}" \
    --body "${source_path}" --content-type "${content_type}" --cache-control "public,max-age=60" \
    --server-side-encryption AES256 --metadata "source-sha256=${source_sha256}" ${put_options[@]+"${put_options[@]}"} 2>&1)"; then
    if [[ "${immutable_scope}" != true || "${upload_result}" != *PreconditionFailed* ]]; then
      echo "${upload_result}" >&2
      exit 1
    fi
  fi
  retained_sha256="$(aws s3api head-object --region "${aws_region}" --bucket "${bucket}" --key "${key}" --query 'Metadata."source-sha256"' --output text)"
  [[ "${retained_sha256}" == "${source_sha256}" ]] || { echo "Checksum verification failed for ${key}." >&2; exit 1; }
  invalidation_paths+=("/${key}")
done < <(upload_sources)

if [[ "${audit_dirty_matomo_only}" == true ]]; then
  invalidation_paths+=('/.well-known/certscore-canary/cross-page-reject-klaro-audit-v1/matomo.php?*')
fi

if [[ "${sentinels_only}" != true && "${immutable_scope}" != true ]]; then
  invalidation_paths=('/.well-known/certscore-canary/*')
fi
invalidation_id="$(aws cloudfront create-invalidation --distribution-id "${distribution_id}" --paths "${invalidation_paths[@]}" --query 'Invalidation.Id' --output text)"
aws cloudfront wait invalidation-completed --distribution-id "${distribution_id}" --id "${invalidation_id}"
echo "CloudFront invalidation ${invalidation_id} completed."

if [[ "${immutable_scope}" == true ]]; then
  while IFS= read -r source_path; do
    relative="${source_path#${source_root}/}"
    source_hash="$(shasum -a 256 "${source_path}" | awk '{print $1}')"
    hosts=(www.ergoveritas.com)
    if [[ "${klaro_dirty_only}" == true || "${klaro_cmp_details_only}" == true || "${audit_read_only}" == true ]]; then hosts+=(ergoveritas.com); fi
    for hostname in "${hosts[@]}"; do
    url="https://${hostname}/.well-known/certscore-canary/${relative}"
    live_hash="$(curl --fail --max-time 20 --silent --show-error "${url}" | shasum -a 256 | awk '{print $1}')"
    [[ "${live_hash}" == "${source_hash}" ]] || { echo "Live checksum verification failed for ${url}." >&2; exit 1; }
    echo "Verified ${url}"
    done
  done < <(selected_sources)
  exit 0
fi

for hostname in ergoveritas.com www.ergoveritas.com; do
  if [[ "${sentinels_only}" == true ]]; then
    while IFS= read -r source_path; do
      relative="${source_path#${source_root}/}"
      source_hash="$(shasum -a 256 "${source_path}" | awk '{print $1}')"
      live_hash="$(curl --fail --location --silent --show-error "https://${hostname}/.well-known/certscore-canary/${relative}" | shasum -a 256 | awk '{print $1}')"
      [[ "${live_hash}" == "${source_hash}" ]] || { echo "Live checksum verification failed for ${hostname}/${relative}." >&2; exit 1; }
      echo "Verified https://${hostname}/.well-known/certscore-canary/${relative}"
    done < <(selected_sources | sort)
  else
    curl --fail --location --silent --show-error "https://${hostname}/.well-known/certscore-canary/manifest.json" | shasum -a 256
  fi
done
echo "Live manifest verification completed."
