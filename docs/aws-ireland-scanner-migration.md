# Ireland scanner migration

**Cutover requires six verified outbound routes and scanner canaries.** This is the AWS-native runbook. The checked-in CloudFormation templates provision the new resources. The existing AWS release workflows will publish the image and activate new admissions. Keep the current regional fleet serving during verification.

CertScore.ai's fixed fleet uses one private subnet in one Ireland Availability Zone and a single image digest in Ireland ECR. Each origin has a dispatch FIFO and two functions that use the same image. One handles starting pages and the other handles crawled pages. Each new scan saves its outbound binding so a retry uses the same proxy, IP, locale, and time zone.

| Outbound location | API and settings value |
| --- | --- |
| Ireland | `eu_ie` |
| Germany | `eu_de` |
| California | `california` |
| United Kingdom (London) | `gb_london` |
| Australia (Sydney) | `au_sydney` |
| Singapore | `sg_singapore` |

The legacy `uk` value continues to mean Ireland and `eu` continues to mean Germany. Reports show verified outbound location separately from Ireland execution and regulatory focus.

## Establish the baseline

1. Record the active web and validation worker task revisions, regional dispatch and result queues, artifact buckets, and a historical report to check after cutover. Record the selected Ireland subnet and AZ ID.
2. Identify the German proxy's existing EIP allocation and match it to its current network interface or NAT gateway. Save the allocation ID, public address, association, and outbound route in the internal rollout record. Repeat the check before cutover and after rollback or retirement. [AWS Elastic IP inventory command](https://docs.aws.amazon.com/cli/latest/reference/ec2/describe-addresses.html)
3. Record each origin's proxy endpoint, endpoint security group, expected public IP, and evidence of the proxy's location. Establish the expected addresses from AWS allocation records or the proxy provider before sending any probe. Record whether each proxy and private endpoint already exists.

```bash
aws ec2 describe-addresses --region eu-central-1 \
  --allocation-ids "$GERMAN_EIP_ALLOCATION_ID" \
  --query 'Addresses[0].{Allocation:AllocationId,Address:PublicIp,Association:AssociationId,Interface:NetworkInterfaceId}' \
  --output json
```

## Bring up the Ireland fleet alongside the existing one

1. Prepare the AWS-native templates and the ECS manifest update locally. After authorization, review change sets for the new resources. The new stacks reference existing ECR, S3, result queues, and the German Elastic IP as inputs. Keep the existing resources under their current ownership. [CloudFormation change sets](https://docs.aws.amazon.com/AWSCloudFormation/latest/UserGuide/using-cfn-updating-stacks-changesets.html)
2. Use a private Network Load Balancer and endpoint service in the existing German VPC to reach the current German proxy from an Ireland interface endpoint. Enable Ireland as a supported consumer region and restrict the endpoint service to the intended consumer. This avoids routing between the overlapping VPC CIDRs. The German proxy continues using its existing outbound route and EIP association. Confirm eligibility of the German service-side AZs separately from the single Ireland scanner AZ. [AWS cross-Region PrivateLink](https://docs.aws.amazon.com/vpc/latest/privatelink/privatelink-share-your-services.html#cross-region-access) · [AWS guidance for overlapping CIDRs](https://docs.aws.amazon.com/pdfs/whitepapers/latest/aws-privatelink/aws-privatelink.pdf#page=14)
3. Limit each scanner security group to its assigned private proxy, private service and crawl control endpoints, and the Ireland S3 gateway. The proxy must reject connections to private, link-local, and internal control destinations. Verify direct IPv4 and IPv6 egress are blocked. Keep the private HTTPS control endpoint on its certificate hostname.
4. Reach the existing California proxy through the private TCP listener and its Ireland peering route. The listener uses its private address as the source for connections to the proxy, so the existing proxy and its Elastic IP continue serving the route. Verify the listener target is healthy before running the IP proof.
5. Reference the Ireland replicas of the existing Web Bot Auth and optional screenshot safety secrets through Secrets Manager dynamic references. Verify replica health through metadata without reading secret values.
6. Release the additive database migration and compatible queue and result readers with `CERTSCORE_FIXED_SCANNER_TARGETS` unset. Provision the verified routes and publish one Ireland image using the [Ireland image workflow](../.github/workflows/scanner-ireland-image.yml). Supply the reviewed, pinned IPLocate Git commit. Bind every new function to that image digest and the selected Ireland subnet.

## Verify all six origins before switching traffic

Run the probe from the selected Ireland subnet using the scanner's route-specific network controls. Repeat it for all six entries. The command checks the already recorded address and prints the value for the scanner manifest. The reflector checks the source address, while the proxy inventory establishes the location.

```bash
answer=$(curl --disable --fail --silent --show-error --max-time 5 \
  --noproxy '' --proxy "$PROXY_URL" --write-out $'\n%{http_code}' \
  https://checkip.amazonaws.com/) || exit 1

node -e '
  const { isIP } = require("node:net");
  const { createHash } = require("node:crypto");
  const [expected, response] = process.argv.slice(1);
  const separator = response.lastIndexOf("\n");
  const ip = response.slice(0, separator).trim();
  if (response.slice(separator + 1) !== "200" || !isIP(ip) || ip !== expected) {
    console.error("Outbound IP verification failed");
    process.exit(1);
  }
  console.log("sha256:" + createHash("sha256").update(ip).digest("hex"));
' "$EXPECTED_IP" "$answer"
```

Keep admissions on the existing fleet while testing. Require six distinct IPs and a match to the original German EIP. Run one owned full-site canary per origin, covering a starting page and a crawled page. Confirm both requests reach the owned fixture from the expected IP. Confirm browser, redirect, policy and transport traffic uses that route, GPC and same-page consent journeys still work, and the report identifies outbound location and Ireland execution. Test an unreachable proxy, wrong IP, and wrong queue binding on isolated canaries. They must fail without site capture. Check the shared Ireland result consumer, private crawl control endpoint, and existing scan deadlines.

## Switch, monitor, and drain

1. After all six routes pass and cutover is authorized, set the complete `CERTSCORE_FIXED_SCANNER_TARGETS` manifest in the web task through the AWS release workflow. Record the previous revision and check that future releases preserve the manifest. Set the repository’s GitHub Actions variable `CERTSCORE_SCANNER_FLEET` to `ireland_fixed`. The deployment command reads that setting before allowing any legacy multi-region scanner promotion.
2. Watch new scan completions and duration, outbound verification failures, result queue age, dead-letter counts, and full-site page completions against the baseline. Check a historical report and verify the German EIP again.
3. Roll back new admissions by restoring the prior web revision with the manifest unset. Keep both fleets, their queues, and result consumers online so accepted work can finish. Roll back if a live route cannot verify, the German EIP changes, or the new fleet loses access to results.
4. Retire the old scanner compute only after its queued, active, retrying, and dead-letter work is accounted for and after separate retirement authorization. Retain the German proxy and EIP, historical artifact buckets, and the access policies needed by old reports.

Use `scripts/ireland-retire-legacy-scanners.mjs` to plan, retire, and verify the old workers. The evidence directory holds the matched dead-letter and terminal scan records (`dlq.json`, `terminal.json`) and a read-only check for active legacy scans and crawls (`drain.json`). The script records the prior queue-trigger and concurrency settings before disabling them. Retain that record with the cutover evidence. The dead-letter messages remain under their existing SQS retention policy.

Require fresh six-route verification before activation. Use `scripts/ireland-scanner-cutover.mjs` with the verified web SHA and Ireland scanner digest to apply the manifest. One Ireland Availability Zone is a shared outage boundary across all six origins.

## Private peering transition

Use the Ireland image workflow for a single immutable digest. The parallel network uses
the generated `peer-hub`, six `ireland-peer` and `peer-return` pairs, six `peer-probe`
checks, and six `peer-fleet` stacks. Use `scripts/ireland-scanner-change-set.sh` for
the CloudFormation plans and reviewed additions. The hub needs one specific /32 per
proxy. Keep the six Elastic IPs and the previous proxy source rules during validation.
The control Lambda only sends claim and finish messages to the fixed CertScore.ai
HTTPS route. Scanner workers have no direct public route. Regenerating a regional
proxy from older bootstrap data requires restoring the new subnet ACL before traffic.

For future scanner releases, update the active `certscore-ireland-fleet-next-<origin>`
stacks with `peer-fleet` and the same verified Ireland digest. Check the active web
manifest first. Do not promote the older fixed or regional stacks. The Ireland-only
release guard stays enabled.

1. Preserve the serving manifest when staging private tests. Require six distinct
   completed two-page fixture reports with the matching outbound IP and GPC observed.
   Before activation, keep the last known working web revision for rollback. Restore
   that exact revision if needed. The original cutover script's rollback mode clears
   fixed admission and is unsuitable for returning from peer to fixed.
2. After activation, verify both running web tasks and repeat all six scans with
   a new batch bound to the serving manifest. Clear the private test setting.
3. Use `scripts/ireland-retire-fixed-network.py MODE DIRECTORY`. The evidence directory
   must contain the candidate manifest, digest, before and after scan ID maps, verified
   receipts, read-only database counts and legacy worker verification. Keep it private.
   Audit first. After both batches pass and all old work drains, use pause, preview,
   check, disconnect and providers in order. Wait for each CloudFormation update to
   settle. Preserve endpoint security groups referenced by paused functions. Retain
   queues, report data, logs and the public application load balancer.
4. The interfaces and spares steps apply only to the listed older Lambda and SQS
   endpoints and two spare California instances. Preserve the original interface
   inventory and pause state. Never apply the superseded regional Terraform
   configuration without reconciling the retired endpoints. Original test Lambdas
   require network reprovisioning before reuse. Do not release rotation addresses.
5. Verify the live manifest, routes, app health and empty error queues again after cleanup.
