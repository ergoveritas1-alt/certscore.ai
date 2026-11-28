import { loadScanSiteAssessment } from "../../../../../../server/scans/site-assessment";
import { pulseResponseSchema } from "@certscore/api-contracts";
import { API_V2_SCAN_ID_PATTERN, apiV2JsonResponse, buildApiV2Error, buildApiV2ScanPulse } from "../../../../../../lib/api-v2/scan-resource";
import { buildPulseProjection } from "../../../../../../lib/pulse/projection";
import { getPublicScanRecord } from "../../../../../../server/scans/get-public-scan-record";
import { enforceApiV2ScanReadThrottle } from "../../../../../../server/pulse/api-v2-read-throttle";

export const dynamic = "force-dynamic";
export const revalidate = 0;

type RouteContext = {
  params: Promise<{
    scanId: string;
  }>;
};

function requestId(request: Request) {
  return request.headers.get("x-request-id") ?? crypto.randomUUID();
}

export async function GET(request: Request, context: RouteContext) {
  const id = requestId(request);
  const { scanId } = await context.params;

  if (!API_V2_SCAN_ID_PATTERN.test(scanId)) {
    return apiV2JsonResponse({
      body: buildApiV2Error({ code: "invalid_url", message: "Invalid scan ID." }),
      requestId: id,
      route: "api-v2-scan-pulse",
      status: 400
    });
  }

  const throttled = await enforceApiV2ScanReadThrottle({ request, requestId: id, route: "api-v2-scan-pulse", scanId });
  if (throttled) return throttled;

  try {
    const scanRecord = await getPublicScanRecord(scanId, { logPrefix: "[api-v2-scan-pulse]" });
    if (!scanRecord || scanRecord.scan.status !== "completed") {
      return apiV2JsonResponse({
        body: buildApiV2Error({ code: "not_found", message: "Scan not found or not eligible for public API v2." }),
        requestId: id,
        route: "api-v2-scan-pulse",
        status: 404
      });
    }

    const requestedUrl = scanRecord.scan.domainHostname ? `https://${scanRecord.scan.domainHostname}` : null;
    const pulse = buildPulseProjection({
      siteAssessment: await loadScanSiteAssessment(scanRecord),
      detail: "standard",
      format: "json",
      freshnessMode: "latest",
      pulseRequestId: `api_v2_${scanRecord.scan.id}`,
      requestedUrl,
      resolutionMode: "reused_existing_scan",
      scanRecord,
      waitSeconds: 0
    });

    return apiV2JsonResponse({
      body: buildApiV2ScanPulse({
        pulse: pulseResponseSchema.parse(pulse),
        scanId: scanRecord.scan.id
      }),
      requestId: id,
      route: "api-v2-scan-pulse",
      status: 200
    });
  } catch (error) {
    console.error("[api-v2-scan-pulse] request failed", { requestId: id, error });
    return apiV2JsonResponse({
      body: buildApiV2Error({ code: "internal_error", message: "CertScore.ai API v2 is temporarily unavailable. Try again later." }),
      requestId: id,
      route: "api-v2-scan-pulse",
      status: 500
    });
  }
}
