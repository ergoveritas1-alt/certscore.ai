import {readFile, writeFile} from "node:fs/promises";
import {canonicalEvidenceBundleSchema} from "../packages/certscore-contracts/src/index";
import {parseCanonicalEvidenceArtifact} from "../packages/certscore-contracts/src/canonical-evidence-artifact";
import {localGpcNetworkInventory} from "./lib/local-gpc-network-inventory";
import {gpcActivityComparisonSchema} from "../packages/certscore-contracts/src/gpc-activity-comparison";

// Export only allowlisted projections from a retained local run. Historical pairs can lack this inventory.
async function main() {
    const args = process.argv.slice(2);
    if (args[0] === "--network-inventory" || args[0] === "--all-http-inventory") {
        const [,source,destination] = args;
        if (!source || !destination) throw Error("Expected a canonical bundle and a destination JSON path");
        const bundle = canonicalEvidenceBundleSchema.parse(parseCanonicalEvidenceArtifact(await readFile(source), {schemaValidation:"caller"}));
        await writeFile(destination, JSON.stringify({scanId:bundle.scanId, rows:localGpcNetworkInventory(bundle,args[0] === "--all-http-inventory"),cookieTimeline:(bundle.gpcObservationSession?.semanticObservation ?? bundle.gpcImpactSemanticObservation)?.localRequestTimeline?.cookiebot, terminalCookiebot:(bundle.gpcObservationSession?.semanticObservation ?? bundle.gpcImpactSemanticObservation)?.localCookiebotState}), {mode:0o600});
        return;
    }
    const [source, destination] = args;
    if (!source || !destination) throw Error("Usage: export-local-gpc-request-evidence <comparison.json> <output.csv>");
    const file = JSON.parse(await readFile(source,"utf8"));
    const pair = gpcActivityComparisonSchema.parse(file.comparison ?? file);
    const columns = ["Scan ID","Visit","Destination","Method","Shared request ID","Network evidence ID","Response evidence ID",
        "Request ms","Sec-GPC","HTTP","Meta inspection","Meta event","Meta LDU","fbp field","fbc field","Advanced matching email field",
        "Advanced matching phone field","Matched Meta cookies","Matched source evidence IDs","CMP timing","CMP sample ms","CMP gap ms",
        "Sale at request","Sharing at request","CMP GPC at request"];
    const csv: Array<Array<string|number|null>> = [columns];
    for (const visit of ["baseline","gpc"] as const) {
        const side=pair.identityComparison?.[visit];
        if (!side) continue;
        for (const row of side.requestEvidence ?? []) {
            const m=row.metaPixel, cmp=row.cmp;
            const sampleMs=cmp.elapsedMs===null ? null : row.requestAtMs + (cmp.timing==="prior" ? -cmp.elapsedMs : cmp.elapsedMs);
            const refs=side.flows.filter(f=>f.evidenceId===row.sharedRequestId && f.metaField && f.sourceTiming==="observed_by_request");
            csv.push([pair.scanId,visit,row.destinationDomain,row.method,row.sharedRequestId,row.networkEvidenceId,row.responseEvidenceId,
                row.requestAtMs,row.secGpc,row.httpStatus,m?.coverage??null,m?.event??null,m?.ldu??null,m?.fbp??null,m?.fbc??null,
                m?.emailField??null,m?.phoneField??null,m ? row.matchedMetaCookies.join(", ")||"none verified" : null,
                [...new Set(refs.map(f=>f.sourceEvidenceId))].join(", ")||null,cmp.timing,sampleMs,cmp.elapsedMs,cmp.sale,cmp.sharing,cmp.gpc]);
        }
    }
    const cell = (value:string|number|null) => {
        const text=String(value??"");
        return '"' + (/^\s*[=+@-]/.test(text) ? "'" : "") + text.replaceAll('"','""') + '"';
    };
    await writeFile(destination,csv.map(r=>r.map(cell).join(",")).join("\r\n")+"\r\n");
}
void main();
