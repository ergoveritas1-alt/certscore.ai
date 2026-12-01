// The edge adds a response header for a California connection. The origin
// returns no location and never echoes caller-supplied request headers.
export const dynamic = "force-dynamic";

export function GET() {
  return new Response(null, {
    status: 204,
    headers: { "Cache-Control": "private, no-store, max-age=0" }
  });
}
