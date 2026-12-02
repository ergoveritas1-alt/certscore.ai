"""Enrich the local spreadsheet's table JSON with evidence from its original scan pairs."""
import argparse
import json
from collections import Counter, defaultdict
from pathlib import Path


def gpp_records(requests, network):
    records = defaultdict(dict)
    for name, key in (("Collection review", "collectionReview"), ("Advertising qualification", "advertisingCollectionQualification")):
        for x in requests.get(key, {}).get("rows", []):
            gpp = x.get("qualification", x).get("gpp")
            if gpp:
                eid = x["evidenceId"]
                if name in records[eid] and records[eid][name] != gpp:
                    raise ValueError("Conflicting duplicate in " + name)
                records[eid][name] = gpp
    for n in network:
        body = n.get("bodyGpp") or {}
        if body.get("coverage") in ("inspected", "query_body_disagreement") and body.get("decoded"):
            records[n["networkEvidenceId"]]["POST body"] = body["decoded"]
    return records


def combined_gpp(proofs, body_coverage):
    def state(g):
        return (g["status"], g["sections"], g["applicableSections"], g.get("sectionIds", []))
    url = [g for source, g in proofs.items() if source != "POST body"]
    body = proofs.get("POST body")
    inspected = [g for g in (url[:1] + ([body] if body else [])) if g["status"] != "not_present"]
    g = (inspected or list(proofs.values()))[0]
    conflict = (body_coverage == "query_body_disagreement" or any(state(x) != state(url[0]) for x in url[1:])
                or any(state(x) != state(g) for x in inspected))
    return ("inventory conflict", []) if conflict else (g["status"], g["sections"] if g["status"] == "decoded" else [])



def enrich(tables, directory):
    sites = tables["Site comparison"]
    cols = sites[0].copy()
    sites[0].extend(["GPP checkpoint outcome", "Checkpoint ms after commit", "Unique GPP requests inspected",
                     "GPP requests decoded", "GPP decoding coverage", "Meta evidence under GPC",
                     "Meta events with fbp inspected", "Meta cookie match eligibility", "Google audience flag coverage",
                     "Microsoft UET state coverage", "Cookiebot marketing at checkpoint", "Cookiebot response at checkpoint"])
    inventory = [["Site", "Scan ID", "Visit", "Network evidence ID", "Inventory", "Destination", "Method",
                  "HTTP", "Sec-GPC", "Decoder outcome", "Section / GPC / sale / sharing", "Decoder reasons", "POST body coverage", "POST body decode"]]
    tables["GPP request inventory"] = inventory
    details, visits = {}, {}
    for row in sites[1:]:
        r = dict(zip(cols, row))
        site = r["Site"]
        data = json.loads((directory / (site + ".json")).read_text())
        if data["scanId"] != r["Scan ID"]:
            raise ValueError("Scan identity mismatch for " + site)
        obs = data["observation"]
        probe = obs["semanticProbe"]
        readiness = obs.get("semanticReadiness", {})
        reason = readiness.get("reason", probe).replace("_", " ")
        receipt = obs.get("cmpStatusReadback", {}).get("source", "")
        ack = obs["acknowledgment"]
        visible = (receipt.replace("visible_", "").replace("_", " ") if receipt.startswith("visible_") else
                   "Visible receipt observed" if ack["observed"] and not receipt else
                   "No visible receipt in completed check" if ack["captureComplete"] else "Receipt check incomplete")
        if receipt.startswith("visible_") and ack.get("observed") is True:
            vendor = {"cookiebot":"Cookiebot","onetrust":"OneTrust","trustarc":"TrustArc","hubspot":"HubSpot"}.get(receipt.split("_")[1],"CMP")
            visible = vendor + " — GPC received (visible)"
        def put(col, value):
            row[cols.index(col)] = value
        put("Visible CMP receipt", visible)
        for col in ("CMP GPC (GPP state)", "CMP sale opt-out", "CMP sharing opt-out"):
            if str(r[col]).lower() == "unknown":
                put(col, "Unknown — " + reason)
        exports = data.get("network", {})
        for export in exports.values():
            if isinstance(export,dict) and export.get("scanId") != data["scanId"]:
                raise ValueError("Cross-scan network export")
        seq = {visit: val.get("rows") if isinstance(val,dict) else val for visit,val in exports.items()}
        for visit in ("baseline", "gpc"):
            visits[site, visit] = data.get("comparison", {}).get("identityComparison", {}).get(visit, {})
            for n in seq.get(visit) or []:
                k = (site, visit, n["networkEvidenceId"])
                if k in details:
                    raise ValueError("Duplicate network evidence")
                details[k] = n
        records = gpp_records(obs["requests"], seq.get("gpc") or [])
        counts = Counter()
        for eid, proofs in records.items():
            projections = list(proofs.values())
            n = details.get((site, "gpc", eid), {})
            body = n.get("bodyGpp") or {}
            status, sections = combined_gpp(proofs, body.get("coverage"))
            counts[status] += 1
            def choice(x):
                return {0: "not applicable", 1: "opted out", 2: "not opted out"}.get(x, "unknown")
            for value in (1, 2):
                counts[value] += any(s.get("gpc") is True and s.get("saleOptOut") == value for s in sections)
            summary = " | ".join(f"{s['sectionId']} / {s.get('gpc')} / {choice(s.get('saleOptOut'))} / {choice(s.get('sharingOptOut'))}" for s in sections)
            inventory.append([site, data["scanId"], "gpc", eid, " + ".join(proofs), n.get("destination", "No network join"),
                              n.get("method", "Unknown"), n.get("httpStatus") or "No verified response join", n.get("secGpc", "Unknown"),
                              status, summary or "No decoded section", ", ".join(dict.fromkeys(z for x in projections for z in x["reasons"])) or "None listed", body.get("coverage","No body inspection retained"),
                              body.get("decoded", {}).get("status","N/A")])
        for val, col in [(1,"GPP with GPC and sale opted out"), (2,"GPP with GPC and sale not opted out")]:
            put(col, counts[val] if counts["decoded"] else "N/A — no decoded request")
        available = isinstance(seq.get("gpc"),list)
        network = seq.get("gpc") or []
        meta = [n["meta"] for n in network if n.get("meta") and n.get("method") != "OPTIONS"]
        identity = visits[site,"gpc"]
        writes = any(w["name"] == "_fbp" for w in identity.get("writes",[]))
        script = any(n["destination"] == "connect.facebook.net" and n["resource"] == "script" for n in network)
        stages = [s for yes,s in [(r["Meta service rows GPC"] not in (0,"Unknown"),"service"), (r["Meta cookie rows GPC"] not in (0,"Unknown"),"cookie snapshot"),
                                  (writes,"_fbp write"), (script,"connect.facebook.net script"), (bool(meta),"pixel event")] if yes]
        inspected = sum(m["fbp"] in ("absent", "present") for m in meta)
        if not meta:
            put("Meta event under GPC", "No main-frame pixel event retained" if available else "Inventory unavailable")
        if not inspected:
            put("Meta fbp present GPC", "N/A — no inspected fbp field")
        eligible = sum(any(m[k] == "present" for k in ("fbp","fbc")) for m in meta)
        if not eligible or not identity:
            put("Meta cookie matches GPC", "N/A — no observed fbp/fbc field" if not eligible else "Identity readback unavailable")
        for endpoint, col in [("google_remarketing", "Google npa off GPC"), ("microsoft_uet","UET granted GPC"),
                              ("microsoft_uet","UET cookie matches GPC")]:
            if not any(n.get("endpoint")==endpoint and n["method"]!="OPTIONS" for n in network):
                put(col, "N/A — no endpoint request" if available else "Inventory unavailable")
        def coverage(endpoint, field):
            rows = [n for n in network if n.get("endpoint")==endpoint and n["method"]!="OPTIONS"]
            return f"{sum(bool(n.get(field)) for n in rows)} of {len(rows)} requests" if rows else "No eligible request" if available else "Inventory unavailable"
        native = exports.get("gpc")
        native = (native.get("terminalCookiebot") or {}) if isinstance(native,dict) else {}
        def native_bool(key):
            val = native.get(key)
            return ("Yes" if val else "No") if isinstance(val,bool) else "No native readback retained"
        row.extend([reason, readiness.get("observedAfterDocumentCommitMs", "No readiness timestamp"), len(records), counts["decoded"],
                    f"{counts['decoded']} of {len(records)} inspected" if records else "No inspected request",
                    ", ".join(stages) or ("No retained Meta evidence" if available else "Inventory unavailable"),
                    inspected, f"{eligible} events with fbp/fbc; " + ("identity capture available" if identity else "identity capture unavailable"),
                    coverage("google_remarketing","googleFlags"),coverage("microsoft_uet","uet"), native_bool("marketing"),native_bool("hasResponse")])
    for name in ("Vendor network","Google audience","Meta pixel","Microsoft UET","Google consent mode","GPC collection review"):
        table=tables[name]
        table[0].extend(["HTTP evidence coverage","Publisher CMP context","Publisher CMP GPC","Publisher sale opt-out",
                         "Publisher sharing opt-out","Publisher state gap ms","POST GPP inspection","POST GPP decoder outcome","POST GPP section IDs"])
        for row in table[1:]:
            n=details.get((row[0],"gpc" if name=="GPC collection review" else row[1],row[5]),{})
            response = n.get("responseCoverage") or ("Verified response join" if n.get("responseEvidenceId") else "No verified network response join")
            publisher = n.get("publisherCmp",{}).get("cmpCoverage") or ("Main document" if n.get("mainFrame") else "Child ancestry not retained" if n else "No network join")
            state = n.get("publisherCmp",{}).get("cmp",{})
            body = n.get("bodyGpp") or {}
            decoded = body.get("decoded",{})
            body_coverage = body.get("coverage") or ("Pre-dates body capture" if n.get("method")=="POST" and n.get("destination") in
                            ("htlb.casalemedia.com","fastlane.rubiconproject.com") else "No reviewed POST captured")
            scope = "See main-document fields" if n.get("mainFrame") else "No bound publisher sample"
            row.extend([response,publisher,*[state.get(k,scope) for k in ("gpc","sale","sharing")],
                        state.get("elapsedMs") if state.get("elapsedMs") is not None else "N/A",body_coverage,
                        decoded.get("status","N/A"),", ".join(str(x) for x in decoded.get("sectionIds",[])) or "N/A"])
    table=tables["ID matches"]
    table[0].append("Writer coverage")
    for row in table[1:]:
        side=visits[row[0],row[1]]
        w=next((w for w in side.get("writes",[]) if w["evidenceId"]==row[12]),None)
        row.append("Writer retained" if w and w.get("writerScriptUrl") else "Write joined; writer unavailable" if w else "No retained source write join")
    table=tables["Prebid"]
    table[0].append("Readback detail")
    for row in table[1:]:
        side=visits[row[0],row[1]]
        row.append(side.get("prebidReadbackReason") or {"observed":"Both ID methods returned", "partial":"Partial return",
                   "not_available":"Unavailable; method-level reason not retained"}.get(side.get("prebidStatus"),"Identity capture unavailable"))
    table=tables["Scan coverage"]
    table[0].append("Receipt source retained")
    for row in table[1:]:
        row.append(row[7])
        row[7]=next(r[cols.index("Visible CMP receipt")] for r in sites[1:] if r[0]==row[0])
    table[0][7]="Visible receipt check"
    return tables


if __name__ == "__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    for arg in ("tables","scans","output"):
        parser.add_argument(arg,type=Path)
    args=parser.parse_args()
    if args.tables.suffix.lower() == ".xlsx":
        from datetime import datetime
        from openpyxl import load_workbook
        workbook=load_workbook(args.tables,read_only=True,data_only=True)
        def cell(value):
            return value.isoformat(timespec="milliseconds")+"Z" if isinstance(value,datetime) else value
        original={sheet.title:[[cell(v) for v in row] for row in sheet.iter_rows(min_row=3,values_only=True)] for sheet in workbook}
        workbook.close()
    else:
        original=json.loads(args.tables.read_text())
    result=enrich(original,args.scans)
    args.output.write_text(json.dumps(result,allow_nan=False))
