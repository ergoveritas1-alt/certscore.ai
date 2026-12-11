import { NextResponse } from "next/server";
import { availableScanOrigins } from "../../../server/scans/available-scan-origins";

export const dynamic = "force-dynamic";

export function GET() {
  return NextResponse.json({ origins: availableScanOrigins() }, { headers: { "Cache-Control": "no-store" } });
}
