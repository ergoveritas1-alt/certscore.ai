"""Bind the local radar adjudications to workbook criteria and retained observations."""

import argparse
import json
from hashlib import sha256
from pathlib import Path

from openpyxl import load_workbook


def retained(receipt, label, pointer, *fields):
    value = receipt
    for key in pointer.strip("/").split("/"):
        value = value[int(key)] if isinstance(value, list) else value[key]
    if fields:
        value = {key: value[key] for key in fields if key in value}
    return {"label": label, "pointer": pointer, "observation": value}


def rule_evidence(receipt, rule):
    if rule["coverage"] == "gap":
        return []
    rule_id = rule["id"]
    page_names = {index: page["name"] for index, page in enumerate(receipt["pages"])}
    starter = "/pages/0"
    cmp = "/cmpScope"
    individual = cmp + "/individualSelection"
    security = "/securityScope/connections"
    browser_security = starter + "/starterSecurity"

    def record(label, pointer, *fields):
        return retained(receipt, label, pointer, *fields)

    if rule_id in {"CM-001", "CM-002"}:
        first_visit = [
            record(f"{name} · first-visit consent controls", f"/pages/{index}/preChoice",
                   "decision", "acceptVisible", "rejectVisible")
            for index, name in page_names.items()
        ]
        for item in first_visit:
            observation = item["observation"]
            item["summary"] = " · ".join([
                f"Decision {observation['decision']}",
                f"Accept {'visible' if observation['acceptVisible'] else 'not visible'}",
                f"Reject {'visible' if observation['rejectVisible'] else 'not visible'}",
            ])
        if rule_id == "CM-001":
            cookies = record("A_dirty · cookie names before consent", f"{cmp}/inventoryComparison/2/cookieSnapshots/beforeChoice")
            cookies["summary"] = ", ".join(cookies["observation"])
            return first_visit + [cookies]
        return first_visit + [record("Starting page · verified Reject", f"{cmp}/starterChoices/1")]
    if rule_id in {"CM-004", "CM-005", "CM-018", "CO-012"}:
        stages = [0] if rule_id == "CM-004" else [1, 2] if rule_id == "CM-005" else [0, 1, 2]
        return [record(f"Saved preferences · {step['stage']}", f"{individual}/steps/{index}",
                       "stage", "visibleServices", "visibleCategories", "verifiedAt", "readback",
                       *("requests",) if rule_id == "CO-012" else ())
                for index, step in enumerate(receipt["cmpScope"]["individualSelection"]["steps"])
                if index in stages]
    if rule_id == "CM-014":
        return [record("Starting page · visible defaults", individual + "/defaults")]
    if rule_id == "CM-008":
        return [record("Starting page · cookie disclosures", starter + "/cmpInventory/cookies"),
                record("Starting page · service disclosures", starter + "/cmpInventory/services")]
    if rule_id in {"CM-009", "CM-010"}:
        return [record("Starting page · configured decision storage", starter + "/cmpInventory/storage"),
                record("Starting page · Accept readback", cmp + "/starterChoices/0"),
                record("Starting page · Reject readback", cmp + "/starterChoices/1")]
    if rule_id in {"CM-011", "CM-012"}:
        return [record("A_dirty · observed and unmatched names", cmp + "/inventoryComparison/2",
                       "unmatchedCookies", "unmatchedServices")]
    if rule_id in {"CM-016", "CM-017", "CO-011"}:
        return [record(f"{name} · return after Reject", f"/pages/{index}/crossPageReject",
                       "verified", "promptVisible", "windowMs", "choiceEvidence",
                       *("requests", "analyticsStorage") if rule_id == "CO-011" else ())
                for index, name in page_names.items() if "crossPageReject" in receipt["pages"][index]]
    if rule_id in {"CM-006", "CM-007", "DSE-001"}:
        return [record("Starting page · privacy notice navigation", starter + "/policy",
                       "url", "status", "reachedBeforeChoice")]
    if rule_id.startswith("DSE-"):
        if rule_id == "DSE-012":
            return [record("Shared notice · linked profile response", starter + "/policy/community", "url", "status")]
        policy_text = receipt["pages"][0]["policy"]["text"]
        excerpts = {
            "DSE-002": ("Controller and privacy contact", "What we use and why"),
            "DSE-003": ("Your rights and choices", "You can withdraw consent"),
            "DSE-004": ("What we use and why", "Who receives information"),
            "DSE-005": ("What we use and why", "Who receives information"),
            "DSE-006": ("What we use and why", "Who receives information"),
            "DSE-014": ("Who receives information", "Community profile\n\n"),
            "DSE-015": ("Cookie choices, language and page delivery", "Optional analytics and media"),
            "DSE-016": ("You can withdraw consent", "You can lodge a complaint"),
            "DSE-017": ("You can lodge a complaint", None),
            "DSE-018": ("Required and optional information", "Your rights and choices"),
        }
        item = record("Shared notice · retained text", starter + "/policy", "url", "text")
        if rule_id in excerpts:
            heading, next_heading = excerpts[rule_id]
            start = policy_text.index(heading)
            end = policy_text.index(next_heading, start + len(heading)) if next_heading else len(policy_text)
            item["observation"]["text"] = policy_text[start:end].strip()
            item["label"] = "Shared notice · retained excerpt"
        if rule_id == "DSE-008":
            return [item, record("A_dirty · retained requests before choice", "/pages/2/preChoice/requests")]
        return [item]
    if rule_id in {"CO-002", "CO-003"}:
        return [record("A_dirty · cookies before consent", "/pages/2/preChoice", "decision", "cookies")]
    if rule_id in {"CO-010", "CO-014", "CO-015", "CO-017"}:
        return [record(f"{page_names[index]} · media embed", f"/pages/{index}/forms/mediaAndUpload/embed")
                for index in (1, 2)]
    if rule_id.startswith("FORM-"):
        number = int(rule_id.split("-")[1])
        if number in (29, 30, 31, 32, 33):
            path, fields = "mediaAndUpload/upload", ("text", "safeguardsVisible", "safeguardsText", "attempts")
        elif number in (18, 20, 22, 23):
            path, fields = "formConsent", ("wording", "actions", "records", "withdrawalHttpStatus")
        elif number in (16, 17, 19, 21):
            path, fields = "contact/marketing", ()
        elif number == 24:
            path, fields = "contact/submission", ("url", "method", "status", "redirects", "secureContext", "protocol")
        elif number in (34, 36):
            path, fields = "contact/validation", ()
        elif 9 <= number <= 15:
            path, fields = "contact/notice", ("status", "url", "httpStatus", "linkLabel", "passage", "matchedFieldLabels", "formNoticeLinks")
        else:
            path, fields = "contact/inventory/forms/0", ("title", "fields")
        return [record(f"{page_names[index]} · {rule['title']}", f"/pages/{index}/forms/{path}", *fields)
                for index in (1, 2)]
    if rule_id.startswith("WSEC-HDR-"):
        if rule_id == "WSEC-HDR-004":
            return [record("Starting page · browser HSTS verification", security + "/hsts")]
        header_names = {
            "001": ("content-security-policy",), "002": ("content-security-policy", "content-security-policy-report-only"),
            "003": ("content-security-policy",), "005": ("strict-transport-security",), "006": ("referrer-policy",),
            "007": ("x-content-type-options",), "008": ("x-frame-options", "content-security-policy"),
            "009": ("server", "x-powered-by"),
        }
        return [record("Starting page · response headers", browser_security + "/headers", *header_names[rule_id[-3:]])]
    pointers = {
        "CO-006": browser_security + "/anonymousSession",
        "WSEC-TLS-001": browser_security + "/tls", "WSEC-TLS-002": security + "/redirect",
        "WSEC-TLS-003": browser_security + "/tls", "WSEC-TLS-004": security + "/nativeTrust",
        "WSEC-TLS-005": security + "/nativeTrust", "WSEC-TLS-006": security + "/protocols",
        "WSEC-TLS-007": security + "/protocols", "WSEC-TLS-008": security + "/protocols",
        "WSEC-TLS-010": browser_security + "/externalResources", "WSEC-TLS-011": security + "/redirect",
        "WSEC-TEC-003": "/securityScope/runtime", "WSEC-EXP-002": security + "/exposure",
        "WSEC-EXP-006": security + "/exposure", "WSEC-CKI-001": browser_security + "/anonymousSession",
        "WSEC-CKI-002": browser_security + "/anonymousSession", "WSEC-CKI-003": browser_security + "/anonymousSession",
        "WSEC-EXT-001": browser_security + "/externalResources",
    }
    if rule_id in pointers:
        return [record(f"Starting page · {rule['title']}", pointers[rule_id])]
    raise ValueError(f"Retained evidence is not mapped for {rule_id}")


def build_details(workbook, receipt, snapshot):
    if receipt["scanId"] != snapshot["evidenceScanId"]:
        raise ValueError("The radar and retained evidence refer to different scans")
    guide = {
        row[1]: (number, row[3:6])
        for number, row in enumerate(workbook["Scoring Guide"].values, 1)
        if row[1] and len(row) >= 6 and all(row[3:6])
    }
    translation_path = Path(__file__).with_name("local-audit-scoring-guide-en.txt")
    translations = {}
    for line in translation_path.read_text(encoding="utf-8").splitlines():
        rule_id, *conditions = (part.strip() for part in line.split(" | "))
        if rule_id in translations or len(conditions) != 3 or not all(conditions):
            raise ValueError(f"Invalid English guidance for {rule_id}")
        translations[rule_id] = conditions
    source_english = {"CM-001", "CO-003", "CO-010", "CO-011", "DSE-001", "FORM-021"}
    scored_rule_ids = {rule["id"] for area in snapshot["areas"] for axis in area["axes"] for rule in axis["rules"]}
    if set(translations) != (guide.keys() & scored_rule_ids) - source_english:
        raise ValueError("English translations must cover every non-English rule in the snapshot")
    sheets = {
        "Consent Management": "Consent Manager Criteria",
        "Cookies & Related Technologies": "Cookie Criteria",
        "Privacy Notice": "Privacy Notice Criteria",
        "Forms": "Form Criteria",
        "Website Security": "Website Security Criteria",
    }
    for area in snapshot["areas"]:
        sheet = sheets[area["name"]]
        criteria = {row[1]: (number, row[4]) for number, row in enumerate(workbook[sheet].values, 1)
                    if row[1] and len(row) > 5 and row[5] and isinstance(row[4], str)}
        for axis in area["axes"]:
            for rule in axis["rules"]:
                rule_id = rule["id"]
                row, criterion = criteria[rule_id]
                guide_row, conditions = guide.get(rule_id, (None, (None, None, None)))
                english = translations.get(rule_id, conditions)
                rule["guide"] = dict(sheet=sheet, row=row, criterion=criterion, guideRow=guide_row,
                                     yes=english[0], no=english[1], notApplicable=english[2])
                rule["evidenceItems"] = rule_evidence(receipt, rule)
                if rule_id == "CM-001":
                    rule["scope"] = "Separate fixture capture · controls on 6 pages"
                    rule["evidence"] = (
                        "The graph uses a separate six-page localhost capture. On the starter page and each of the five "
                        "fixture pages, the runner opened a fresh browser context and recorded visible Accept and Reject controls "
                        "while the choice was undecided. The banner result uses those controls as evidence of presence. "
                        "The detailed CMP inventory was captured only on the starter page. "
                        "Pre-consent advertising and replay cookie evidence for this rule came from A_dirty."
                    )
                if rule_id == "CM-002":
                    rule["scope"] = "Separate fixture capture · 6 visibility checks · starter click"
                    rule["evidence"] = (
                        "The runner recorded visible first-layer Reject controls on all six fixture pages before choice. "
                        "The separate first-layer Reject action and saved-choice readback linked below were captured on the starter page."
                    )
    return snapshot


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("workbook", type=Path)
    parser.add_argument("receipt", type=Path)
    parser.add_argument("snapshot", type=Path)
    args = parser.parse_args()
    workbook = load_workbook(args.workbook, read_only=True, data_only=True)
    receipt = json.loads(args.receipt.read_text())
    snapshot = json.loads(args.snapshot.read_text())
    enriched = build_details(workbook, receipt, snapshot)
    enriched["workbookSha256"] = sha256(args.workbook.read_bytes()).hexdigest()
    args.snapshot.write_text(json.dumps(enriched, ensure_ascii=False, indent=2) + "\n")
