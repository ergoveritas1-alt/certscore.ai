import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ReportPageEventTimeline } from "./report-page-event-timeline";
import { RuntimeObservationTimeline } from "./runtime-observation-sections";
import type { RejectJourneyReport } from "../../lib/scans/cross-page-reject-summary";

const path = {coverage:"complete" as const,clockLabel:"Times from confirmed Accept",events:[{at:"0s",atMs:0,label:"Accept confirmed",detail:"Confirmed decision",tone:"positive" as const}]};
test("timeline defaults to pre-consent and only offers available retained action views", () => {
  for (const accept of [null,path]) for (const reject of [null,path]) {
    const html=renderToStaticMarkup(<ReportPageEventTimeline events={[]} accept={accept} reject={reject}/>);
    assert.match(html, /Consent journey \(Pre-consent\) timeline/);
    assert.equal(html.includes(">Accept</button>"),!!accept);
    assert.equal(html.includes(">Reject</button>"),!!reject);
    if (accept || reject) assert.match(html, /aria-pressed="true"[^>]*>Pre-consent/);
    else assert.doesNotMatch(html, /Page event timeline view/);
    assert.doesNotMatch(html, /Times from confirmed Accept/);
  }
});

test("timeline concerns color the marker, time, label and detail red while ordinary events stay neutral", () => {
  const events = [{at:"0.06s",atMs:60,label:"Non-essential request",detail:"Retained issue evidence",tone:"concern" as const}];
  const concern = renderToStaticMarkup(<RuntimeObservationTimeline compact events={events}/>);
  assert.match(concern, /bg-rose-500 ring-rose-500/);
  assert.match(concern, /text-rose-700[^>]*>0.06s/);
  assert.match(concern, /text-rose-800[^>]*>Non-essential request/);
  assert.match(concern, /text-rose-700[^>]*>Retained issue evidence/);
  const ordinary = renderToStaticMarkup(<RuntimeObservationTimeline compact events={events.map(event=>({...event,tone:"neutral"}))}/>);
  assert.doesNotMatch(ordinary, /text-rose|bg-rose/);
});


test("timeline never subtracts observation times without same-session comparison proof", () => {
  const html = renderToStaticMarkup(<RuntimeObservationTimeline compact events={[
    { at: "10.13s", atMs: 10126, label: "Cookie observed", detail: "Snapshot observation", tone: "concern" },
    { at: "12.9s", atMs: 12903, label: "Consent banner", detail: "Controls observed", tone: "positive" },
  ]}/>);
  assert.doesNotMatch(html, /before consent surface|2.78s/);
  assert.match(html, /10.13s/);
  assert.match(html, /12.9s/);
});

test("partial retained paths still offer both action tabs",()=>{
 const html=renderToStaticMarkup(<ReportPageEventTimeline events={[]} accept={{...path,coverage:"limited"}} reject={{...path,coverage:"limited"}}/>);
 assert.match(html,/>Accept<\/button>/);assert.match(html,/>Reject<\/button>/);
});


test("GPC joins the right-aligned timeline switcher independently of action controls", () => {
  for (const accept of [null,path]) for (const reject of [null,path]) {
    const html = renderToStaticMarkup(<ReportPageEventTimeline events={[]} accept={accept} reject={reject} gpc={{...path,clockLabel:"Times from GPC visit start"}} />);
    assert.match(html, /ml-auto flex shrink-0 gap-1/);
    assert.match(html, />GPC<\/button>/);
    assert.equal(html.includes(">Accept</button>"), !!accept);
    assert.equal(html.includes(">Reject</button>"), !!reject);
    assert.match(html, /aria-pressed="true"[^>]*>Pre-consent/);
  }
});

test("a shared phase selection controls the displayed timeline and stale phases reset together", () => {
  const html=renderToStaticMarkup(<ReportPageEventTimeline embedded selectedPhase="accept" onPhaseChange={()=>{}} events={[]} accept={path}/>);
  assert.match(html,/Consent journey \(Accept\) timeline/);
  assert.match(html,/aria-pressed="true"[^>]*>Accept/);
  assert.match(html,/Times from confirmed Accept/);
  const unavailable=renderToStaticMarkup(<ReportPageEventTimeline selectedPhase="reject" events={[]} accept={path}/>);
  assert.match(unavailable,/Consent journey \(Pre-consent\) timeline/);
  assert.doesNotMatch(unavailable,/Consent journey \(Same-page Reject\) timeline/);
});

test("the Reject paths have separate controls and only the selected evidence is shown", () => {
  const rejectJourneys: RejectJourneyReport = { missing: 0, results: [{
    scanId: "07ff8419-d8b0-486b-a5a1-164a2d394e5f", auditedUrl: "http://127.0.0.1/runtime-transport.html",
    result: { status: "unavailable", reason: "no_approved_route" },
  }] };
  const reject = { ...path, clockLabel: "Same-page Reject clock",
    events: [{ ...path.events[0]!, label: "Same-page Reject recorded" }] };
  const samePage = renderToStaticMarkup(<ReportPageEventTimeline events={[]} reject={reject}
    rejectJourneys={rejectJourneys} selectedPhase="reject" />);
  assert.match(samePage, /aria-pressed="true"[^>]*>Same-page Reject<\/button>/);
  assert.match(samePage, />Cross-page Reject<\/button>/);
  assert.match(samePage, /Same-page Reject recorded/);
  assert.doesNotMatch(samePage, /Cross-page Reject wasn’t run/);
  const crossPage = renderToStaticMarkup(<ReportPageEventTimeline events={[]} reject={reject}
    rejectJourneys={rejectJourneys} selectedPhase="reject-cross-page" />);
  assert.match(crossPage, /aria-pressed="true"[^>]*>Cross-page Reject<\/button>/);
  assert.match(crossPage, /No eligible second page was available for this Reject journey/);
  assert.doesNotMatch(crossPage, /Same-page Reject recorded|No event times retained/);
});

test("the Reject paths have separate controls and only the selected evidence is shown", () => {
  const rejectJourneys: RejectJourneyReport = { missing: 0, results: [{
    scanId: "07ff8419-d8b0-486b-a5a1-164a2d394e5f", auditedUrl: "http://127.0.0.1/runtime-transport.html",
    result: { status: "unavailable", reason: "no_approved_route" },
  }] };
  const reject = { ...path, clockLabel: "Same-page Reject clock",
    events: [{ ...path.events[0]!, label: "Same-page Reject recorded" }] };
  const samePage = renderToStaticMarkup(<ReportPageEventTimeline events={[]} reject={reject}
    rejectJourneys={rejectJourneys} selectedPhase="reject" />);
  assert.match(samePage, /aria-pressed="true"[^>]*>Same-page Reject<\/button>/);
  assert.match(samePage, />Cross-page Reject<\/button>/);
  assert.match(samePage, /Same-page Reject recorded/);
  assert.doesNotMatch(samePage, /Cross-page Reject wasn’t run/);
  const crossPage = renderToStaticMarkup(<ReportPageEventTimeline events={[]} reject={reject}
    rejectJourneys={rejectJourneys} selectedPhase="reject-cross-page" />);
  assert.match(crossPage, /aria-pressed="true"[^>]*>Cross-page Reject<\/button>/);
  assert.match(crossPage, /No eligible second page was available for this Reject journey/);
  assert.doesNotMatch(crossPage, /Same-page Reject recorded|No event times retained/);
});
