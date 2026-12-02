"""Project the local paired network export into redacted, workbook-ready POST rows."""
import argparse
import json
import re
from pathlib import Path


def reddit_uuid_comparisons(scan):
    """Match individual retained requests inside one verified pair and key scope."""
    pair = scan.get("comparison", {})
    identity = pair.get("identityComparison", {})
    visits = ("baseline","gpc")
    scopes = [identity.get(v, {}).get("tokenScopeRef") for v in visits]
    bound = (bool(scan.get("scanId")) and pair.get("scanId") == scan["scanId"]
             and identity.get("tokenScope") == "scan" and isinstance(scopes[0], str)
             and re.fullmatch(r"[a-f0-9]{32}", scopes[0]) and scopes[0] == scopes[1])
    reddit = {}
    for visit in visits:
        export = scan["network"].get(visit) or {}
        if export and export.get("scanId") != scan["scanId"]:
            raise ValueError("Visit export belongs to another scan")
        reddit[visit] = {}
        for row in export.get("rows", []):
            fact = row.get("vendorPost") or {}
            if fact.get("kind") != "reddit_pixel" or row["method"] != "POST":
                continue
            witness = fact.get("uuidToken") or {}
            token = witness.get("id")
            if not (bound and witness.get("scopeRef") == scopes[0] and isinstance(token, str)
                    and re.fullmatch(r"scan-[a-f0-9]{32}", token)
                    and fact.get("coverage") == "complete" and fact.get("uuid") == "present"):
                token = None
            eid = row["networkEvidenceId"]
            if eid in reddit[visit]:
                raise ValueError("Duplicate Reddit request evidence")
            reddit[visit][eid] = token
    result = {}
    for visit, opposite in (visits, visits[::-1]):
        peers = reddit[opposite]
        for eid, token in reddit[visit].items():
            same = [key for key, value in peers.items() if token and value == token]
            if same:
                status = "Same UUID"
            elif token and peers and all(peers.values()):
                status = "Different UUID"
            else:
                status = "Indeterminate"
            result[visit,eid] = (token or "Unavailable",status,", ".join(same or list(peers)) or "None retained")
    return result


def reddit_cookie_columns(post_token, visit_identity, request_ms):
    if post_token == "Unavailable":
        return ("POST token unavailable",) + ("Unavailable",) * 6
    writes = visit_identity.get("redditCookieWrites") or []
    if not writes:
        return ("No write token retained",) + ("None retained",) * 6
    matches = [w for w in writes if w["tokenId"] == post_token]
    rows = matches or writes
    status = "Matched cookie write" if matches else "No retained match"
    elapsed = [w["msFromVisitStart"] - request_ms for w in rows] if request_ms is not None else []
    def joined(key):
        return ", ".join(w[key] or "Unknown" for w in rows)
    return (status, joined("tokenId"), joined("evidenceId"), joined("name"), joined("domain"),
            joined("writerScriptUrl"),
            elapsed[0] if len(elapsed) == 1 else ", ".join(map(str, elapsed)) or "Unknown")


def digest_label(algorithms):
    if algorithms is None:
        return "Unavailable"
    names = {"md5": "MD5", "sha1": "SHA-1", "sha256": "SHA-256", "sha512": "SHA-512"}
    return ", ".join(names[algorithm] for algorithm in algorithms) if algorithms else "No match"


def digest_variant_label(matches):
    if matches is None:
        return "Unavailable"
    steps = {"url_decode": "URL decode", "trim": "trim whitespace", "remove_uuid_hyphens": "remove UUID hyphens",
             "lowercase": "lowercase", "uppercase": "uppercase"}
    parts = {"full": "full", "prefix": "leading portion", "suffix": "trailing portion"}
    return " | ".join(
        " · ".join([digest_label([match["algorithm"]]), parts[match["part"]],
                    " then ".join(steps[step] for step in match["normalization"]) or "original input"])
        for match in matches
    ) or "No match"


def reddit_session_columns(post_token, visit_identity, request_ms, request_evidence_id):
    writes = visit_identity.get("redditSessionStorageWrites") or []
    if not writes:
        return ("No write retained",) * 2 + ("None retained",) * 4 + ("No write retained",) * 8
    cookie_tokens = {w["tokenId"] for w in visit_identity.get("redditCookieWrites", [])}
    def compare(session, tokens):
        if not session:
            return "JSON not inspected"
        if session["shape"] not in ("object", "array"):
            return "Indeterminate" if session["shape"] != "scalar" else "JSON scalar"
        fields = session["fields"]
        if not fields:
            return "No eligible string fields"
        if not tokens:
            return "Target token unavailable"
        matched = sorted({f["name"] for f in fields if f["tokenId"] in tokens})
        return "Match · " + ", ".join(matched) if matched else "No match in reviewed fields"
    shapes = {"object": "JSON object", "array": "JSON array", "scalar": "JSON scalar",
              "unavailable": "Unavailable", "not_json_or_unsupported": "Non-JSON or unsupported"}
    post, cookie, shape, hash_fields = [], [], [], []
    encoding_columns = [[], [], [], []]
    post_digests, cookie_digests = [], []
    post_variants, cookie_variants = [], []
    for write in writes:
        result = write.get("jsonComparison")
        encoding = result.get("encodingMatches", {}) if result else {}
        digests = result.get("digestMatches", {}) if result else {}
        variants = result.get("digestVariantMatches", {}) if result else {}
        variant_post = next((m for m in variants.get("posts", []) if m["networkEvidenceId"] == request_evidence_id), {})
        post_variants.append(digest_variant_label(variant_post.get("matches")))
        cookie_variants.append(digest_variant_label(variants.get("cookie")))
        digest_post = next((m for m in digests.get("posts", []) if m["networkEvidenceId"] == request_evidence_id), {})
        post_digests.append(digest_label(digest_post.get("algorithms")))
        cookie_digests.append(digest_label(digests.get("cookie")))
        encoded_post = next((m for m in encoding.get("posts", []) if m["networkEvidenceId"] == request_evidence_id), {})
        encoded_cookie = encoding.get("cookie") or {}
        for column, outcome in zip(encoding_columns, (encoded_post.get("urlEncoded"), encoded_post.get("base64Encoded"),
                                                      encoded_cookie.get("urlEncoded"), encoded_cookie.get("base64Encoded"))):
            column.append("Match" if outcome is True else "No match" if outcome is False else "Unavailable")
        if result:
            outcome = next((m["matched"] for m in result["postMatches"]
                            if m["networkEvidenceId"] == request_evidence_id), None)
            def label(value):
                return "Match under another key" if value is True else "No match under other keys" if value is False else "Indeterminate"
            post.append(label(outcome))
            cookie.append(label(result["cookieMatched"]))
            shape.append(shapes[result["shape"]])
            hash_fields.append("Match results only")
            continue
        session = write.get("json")
        post.append(compare(session, {post_token} if post_token != "Unavailable" else set()))
        cookie.append(compare(session, cookie_tokens))
        shape.append(shapes[session["shape"]] if session else "Whole-value token only")
        if session:
            field_tokens = ", ".join(f'{f["name"]}: {f["tokenId"]}' for f in session["fields"])
            hash_fields.append(field_tokens or "None retained")
        else:
            hash_fields.append(write["tokenId"])
    elapsed = [w["msFromVisitStart"] - request_ms for w in writes] if request_ms is not None else []
    return (" | ".join(post), " | ".join(cookie), " | ".join(shape), " | ".join(hash_fields),
            ", ".join(w["evidenceId"] for w in writes),
            elapsed[0] if len(elapsed) == 1 else ", ".join(map(str, elapsed)) or "Unknown",
            *(" | ".join(column) for column in encoding_columns),
            " | ".join(post_digests), " | ".join(cookie_digests),
            " | ".join(post_variants), " | ".join(cookie_variants))


def post_table(scan):
    table = [["Collector", "Visit", "Request evidence ID", "Sec-GPC", "uuid", "click_id",
              "US Privacy sale opt-out", "npa", "rdp", "ltd", "gcs", "gcd field", "GPP field", "GPP SID field",
              "Reviewed query fields", "Reviewed body fields", "Inspection", "ID match by request", "HTTP",
              "Browser outcome", "Destination", "Cookiebot marketing", "Cookiebot responded",
              "ms since Cookiebot reading", "Native HTTP hop", "Scan ID"]]
    comparison = reddit_uuid_comparisons(scan)
    table[0][5:5] = ["Reddit UUID scan token", "UUID vs opposite visit", "Opposite visit evidence IDs",
                      "UUID vs cookie write", "Cookie write scan token", "Cookie write evidence IDs",
                      "Cookie name", "Cookie domain", "Cookie writer", "Write minus POST (ms)",
                      "Session JSON vs POST UUID", "Session JSON vs cookie", "Session value shape",
                      "Session JSON field tokens", "Session write evidence IDs", "Session write minus POST (ms)",
                      "URL-encoded POST UUID", "Base64-encoded POST UUID", "URL-encoded cookie ID", "Base64-encoded cookie ID",
                      "Hash of POST UUID in sessionStorage", "Hash of cookie ID in sessionStorage",
                      "POST UUID hash variant in sessionStorage", "Cookie hash variant in sessionStorage",
                      "Cookie hash in POST UUID", "Compared cookie write evidence IDs", "Cookie hash variant in POST UUID",
                      "Cookie UUID component vs POST UUID", "Pixel script review",
                      "Trace cookie write evidence IDs", "Verified pixel script evidence ID", "Reddit script load evidence IDs"]
    identity = scan.get("comparison", {}).get("identityComparison", {})
    for visit in ("baseline", "gpc"):
        network = scan["network"].get(visit)
        if not network:
            continue
        if network["scanId"] != scan["scanId"]:
            raise ValueError("Visit export belongs to another scan")
        side = identity.get(visit)
        matched = {f["evidenceId"] for f in (side or {}).get("flows", []) if f["sourceTiming"] == "observed_by_request"}
        for r in network["rows"]:
            post, analytics = r.get("vendorPost"), r.get("googleConsent")
            if r["method"] != "POST" or not (post or analytics):
                continue
            facts = post or {}
            if post:
                collector = {"reddit_pixel": "Reddit pixel", "google_ads_ccm": "Google Ads CCM"}[post["kind"]]
            else:
                collector = "Google Analytics" if r["destination"].endswith(".google-analytics.com") else "Google consent mode"
            def field(key):
                return facts.get(key, "N/A" if post else "Not inspected")
            if post:
                npa, gcs, gcd = field("npa"), field("gcs"), field("gcd")
            else:
                npa, gcs = analytics["npa"], analytics["gcs"]
                gcd = "present" if analytics["gcdPresent"] else "absent"
            cmp = r.get("publisherCmp", r)["cookiebot"]
            def state(key):
                v = cmp[key]
                return "No" if v is False else "Yes" if v is True else "Unknown"
            def locations(key):
                if not post:
                    return "Not retained"
                if facts[key]:
                    return ", ".join(facts[key])
                return "None" if facts["coverage"] == "complete" else "None verified"
            eid = r.get("sharedRequestId")
            match = "Unavailable" if not side or not eid else "Matched" if eid in matched else "No retained match"
            table.append([collector, visit, r["networkEvidenceId"], r["secGpc"],field("uuid"),field("clickId"),
                          field("saleOptOut"),npa,field("rdp"),field("ltd"),gcs,gcd,field("gpp"),field("gppSid"),
                          locations("queryFields"),locations("bodyFields"), facts.get("coverage","Typed consent fields only"),
                          match,r.get("httpStatus") or "Unknown",r.get("httpFailure","No failure observed"),r["destination"],
                          state("marketing"),state("hasResponse"),cmp["elapsedMs"] if cmp["timing"]=="prior" else "Unknown",
                          r.get("httpHopRef","Unavailable"),scan["scanId"]])
            compared = comparison.get((visit,r["networkEvidenceId"]))
            if compared:
                request_ms = r.get("requestStartMs")
                cookie_digest = next((row for row in (side or {}).get("redditCookiePostHashMatches", [])
                                      if row["networkEvidenceId"] == r["networkEvidenceId"]), {})
                trace = next((row for row in (side or {}).get("redditUuidTrace", [])
                              if row["networkEvidenceId"] == r["networkEvidenceId"]), {})
                component = trace.get("componentMatched")
                reviews = {"reviewed": "Reviewed build extracts UUID after timestamp",
                           "different_build": "Different script build", "unavailable": "Unavailable"}
                script_id = trace.get("pixelScriptEvidenceId")
                script_evidence = next((row["networkEvidenceId"] for row in network["rows"]
                                        if script_id and row.get("sharedRequestId") == script_id), script_id)
                script_loads = [row["networkEvidenceId"] for row in network["rows"]
                                if row["destination"] == "www.redditstatic.com" and row["resource"] == "script"
                                and row["method"] == "GET" and row.get("mainFrame") is True
                                and row.get("httpStatus") == 200 and row.get("requestStartMs") is not None
                                and request_ms is not None and row["requestStartMs"] <= request_ms]
                table[-1][5:5] = (compared + reddit_cookie_columns(compared[0], side, request_ms)
                                  + reddit_session_columns(compared[0], side or {}, request_ms, r["networkEvidenceId"])
                                  + (digest_label(cookie_digest.get("algorithms")),
                                     ", ".join(cookie_digest.get("cookieWriteEvidenceIds", [])) or "Unavailable",
                                     digest_variant_label(cookie_digest.get("variants")),
                                     "Exact match" if component is True else "No match" if component is False else "Unavailable",
                                     reviews[trace.get("pixelScriptReview", "unavailable")],
                                     ", ".join(trace.get("comparedCookieWriteEvidenceIds", [])) or "Unavailable",
                                     script_evidence or "Unavailable",
                                     ", ".join(script_loads) or "None retained"))
            else:
                table[-1][5:5] = ("N/A",) * 32
    order = {"Reddit pixel": 0, "Google Ads CCM": 1}
    table[1:] = sorted(table[1:], key=lambda r:(order.get(r[0],2),r[0],r[1]))
    return table


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("scan", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    args.output.write_text(json.dumps(post_table(json.loads(args.scan.read_text()))))
