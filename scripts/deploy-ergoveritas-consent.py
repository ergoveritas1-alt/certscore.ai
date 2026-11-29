"""Stage exact ErgoVeritas consent pages. Apply the staged bytes after verification."""
import argparse
from concurrent.futures import ThreadPoolExecutor
from hashlib import sha256
import json
from pathlib import Path
import subprocess
from ergoveritas_consent import CONSENT, PAGES, with_consent

ACCOUNT = "199536052647"
REGION = "us-west-1"
BUCKET = "ergoveritas-com-static-199536052647"
DISTRIBUTION = "E3334DYFHSC1PR"
ASSETS = {f"assets/ergo-consent/{name}": CONSENT / name for name in (
    "config.js", "klaro-0.7.21.js", "LICENSE.txt",
)}

def aws(*args):
    out = subprocess.run(["aws", *args, "--region", REGION, "--output", "json",
                          "--no-cli-pager"], text=True, capture_output=True)
    if out.returncode:
        raise RuntimeError(out.stderr.strip())
    return json.loads(out.stdout or "null")

def object_args(key):
    return ["--bucket", BUCKET, "--expected-bucket-owner", ACCOUNT, "--key", key]

def stage(key):
    before = args.directory / "before" / key
    after = args.directory / "site" / key
    for path in (before, after):
        path.parent.mkdir(parents=True, exist_ok=True)
    try:
        head = aws("s3api", "get-object", *object_args(key), str(before))
    except RuntimeError as exc:
        if key not in ASSETS or "NoSuchKey" not in str(exc):
            raise
        head = {}
    if head.get("ContentEncoding") or head.get("WebsiteRedirectLocation"):
        raise ValueError(f"Unexpected encoded document or redirect at {key}")
    data = ASSETS[key].read_bytes() if key in ASSETS else with_consent(before.read_bytes().decode()).encode()
    after.write_bytes(data)
    return {"key":key, "etag":head.get("ETag"), "metadata":head.get("Metadata", {}),
            "type":head.get("ContentType") or ("text/javascript" if key.endswith(".js") else "text/plain"),
            "cache":head.get("CacheControl") or "public,max-age=60",
            "changed":not head or before.read_bytes() != data, "sha256":sha256(data).hexdigest()}

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("directory", type=Path)
parser.add_argument("--apply", action="store_true")
args = parser.parse_args()
keys = [*ASSETS, *PAGES]
if aws("sts", "get-caller-identity")["Account"] != ACCOUNT:
    raise RuntimeError("Unexpected account")
config = aws("cloudfront", "get-distribution", "--id", DISTRIBUTION)["Distribution"]["DistributionConfig"]
if "ergoveritas.com" not in config["Aliases"]["Items"] or not any(
    row["DomainName"] == f"{BUCKET}.s3.{REGION}.amazonaws.com" for row in config["Origins"]["Items"]
):
    raise RuntimeError("Unexpected distribution")
manifest = args.directory / "manifest.json"
if not args.apply:
    if manifest.exists():
        raise ValueError("Choose a fresh staging directory")
    with ThreadPoolExecutor(4) as pool:
        rows = list(pool.map(stage, keys))
    manifest.write_text(json.dumps(rows, indent=2))
    print(f"Staged {len(PAGES)} pages and {len(ASSETS)} assets")
else:
    rows = json.loads(manifest.read_text())
    if [r["key"] for r in rows] != keys:
        raise ValueError("Unexpected scope")
    for row in rows:
        key = row["key"]
        after = args.directory / "site" / key
        if sha256(after.read_bytes()).hexdigest() != row["sha256"]:
            raise ValueError(f"Staged bytes changed at {key}")
    for row in rows:
        if not row["changed"]:
            continue
        key = row["key"]
        aws("s3api", "put-object", *object_args(key), "--body", str(args.directory / "site" / key),
            "--if-match" if row["etag"] else "--if-none-match", row["etag"] or "*",
            "--content-type", row["type"], "--cache-control", row["cache"],
            "--server-side-encryption", "AES256", "--metadata",
            json.dumps({**row["metadata"], "source-sha256":row["sha256"]}))
        print(f"Published {key}", flush=True)
    paths = {"/" + k for k in keys}
    for key in PAGES:
        if key.endswith("index.html"):
            route = "/" + key[:-len("index.html")]
            paths.update([route, route.rstrip("/") or "/"])
    result = aws("cloudfront", "create-invalidation", "--distribution-id", DISTRIBUTION, "--paths", *sorted(paths))
    print(result["Invalidation"]["Id"], flush=True)
