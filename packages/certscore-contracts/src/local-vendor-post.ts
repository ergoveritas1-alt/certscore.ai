import {z} from "zod";

const fields=z.enum(["uuid","click_id","npa","rdp","ltd","us_privacy","gcs","gcd","gpp","gpp_sid",
    "dpm","dpcc","dprc","event"]);
const envelope=z.object({
    coverage:z.enum(["complete","body_unavailable","unsupported_body","limited","invalid_query"]),
    queryFields:z.array(fields).max(10), bodyFields:z.array(fields).max(10),
});
const identity=z.enum(["present","absent","empty","unrecognized","duplicate","unknown"]);
const flag=z.enum(["on","off","absent","unrecognized","duplicate","unknown"]);
const presence=z.enum(["present","empty","absent","duplicate","unknown","unrecognized"]);
export const localVendorPostSchema=z.discriminatedUnion("kind",[
    envelope.extend({kind:z.literal("reddit_pixel"),uuid:identity,clickId:identity,
        processing:z.object({
            dpm:z.enum(["ldu","absent","duplicate","unknown","unrecognized"]),
            dpcc:z.enum(["US","other","absent","duplicate","unknown","unrecognized"]),
            dprc:z.enum(["CA","other","absent","duplicate","unknown","unrecognized"]),
            event:z.enum(["page_visit","view_content","lead","purchase","sign_up","other","absent","duplicate","unknown","unrecognized"]),
        }).strict().optional(),
        uuidToken:z.object({id:z.string().regex(/^scan-[a-f0-9]{32}$/),scopeRef:z.string().regex(/^[a-f0-9]{32}$/)}).strict().optional()}).strict(),
    envelope.extend({kind:z.literal("google_ads_ccm"),rdp:flag,npa:flag,ltd:flag,
        saleOptOut:z.enum(["yes","no","not_applicable","absent","duplicate","unknown","unrecognized"]),
        gcs:z.enum(["G100","G101","G110","G111","absent","duplicate","unknown","unrecognized"]),
        gcd:presence,gpp:presence,gppSid:presence}).strict(),
]);
