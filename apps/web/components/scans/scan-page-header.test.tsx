import assert from "node:assert/strict";
import test from "node:test";
import React, { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ScanPageHeader } from "./scan-page-header";

Object.assign(globalThis, { React });

test("ScanPageHeader can override completed status for limited coverage", () => {
  const html = renderToStaticMarkup(
    createElement(ScanPageHeader, {
      status: "completed",
      statusLabel: "Limited",
      statusTone: "info",
      title: "Scan: latimes.com"
    })
  );

  assert.match(html, /Limited/);
  assert.doesNotMatch(html, />Completed</);
});

test("ScanPageHeader can hide the status badge", () => {
  const html = renderToStaticMarkup(
    createElement(ScanPageHeader, {
      showStatus: false,
      status: "completed",
      title: "Scan: example.com"
    })
  );

  assert.doesNotMatch(html, /Completed/);
});

test("ScanPageHeader places scan source badge above the created timestamp row", () => {
  const html = renderToStaticMarkup(
    createElement(ScanPageHeader, {
      createdAtLabel: "Created Jun 4, 2026, 8:13 AM PDT (scan time: 5 sec)",
      scanFromLabel: "EU",
      scanFromValue: "eu",
      status: "completed",
      statusLabel: "Limited",
      statusTone: "info",
      title: "Scan: example.edu"
    })
  );

  assert.match(html, /Scan source/);
  assert.match(html, /Scan executed from Germany \(EU\); regional consent interfaces can differ/);
  assert.match(html, /role="tooltip"/);
  assert.match(html, /aria-describedby="scan-source-context-eu"/);
  assert.doesNotMatch(html, /Scanned from/);
  assert.doesNotMatch(html, />EU</);
  assert.ok(html.indexOf("Limited") < html.indexOf("Scan source: EU"));
  assert.ok(html.indexOf("Scan source: EU") < html.indexOf("Scan executed from Germany"));
  assert.ok(html.indexOf("Scan executed from Germany") < html.indexOf("Created Jun 4, 2026"));
  assert.doesNotMatch(html, /<p[^>]*>Scan executed from Germany/);
  assert.match(
    html,
    /<\/div><div class="flex flex-wrap items-center gap-1\.5 text-xs font-normal text-slate-400">Created Jun 4, 2026, 8:13 AM PDT \(scan time: 5 sec\)<\/div>/
  );
});

test("ScanPageHeader shows no regional context for default scan source", () => {
  const html = renderToStaticMarkup(
    createElement(ScanPageHeader, {
      createdAtLabel: "Created Jun 4, 2026, 8:13 AM PDT",
      scanFromLabel: "Default",
      scanFromValue: "default",
      status: "completed",
      title: "Scan: example.edu"
    })
  );

  assert.doesNotMatch(html, /regional consent interfaces can differ/);
});

test("ScanPageHeader uses a browser-origin icon for Chrome extension scans", () => {
  const html = renderToStaticMarkup(
    createElement(ScanPageHeader, {
      scanFromLabel: "Chrome browser",
      scanFromValue: "local_extension",
      status: "completed",
      title: "Scan: codeable.io"
    })
  );

  assert.match(html, /Scan source: Chrome browser/);
  assert.match(html, /<circle cx="8" cy="9" r="1\.2"/);
  assert.doesNotMatch(html, /regional consent interfaces can differ/);
});
