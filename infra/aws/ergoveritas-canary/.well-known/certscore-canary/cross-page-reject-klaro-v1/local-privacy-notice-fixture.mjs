const sharedSections = `
  <h2>Who runs this demo</h2>
  <p>ErgoVeritas Demo Services is the controller for this fictional service. This privacy notice describes a pretend support desk and an optional product email list. All accounts, organisations and processing in the examples are synthetic.</p>
  <h2>What the demo uses</h2>
  <p>The support desk uses your name, email address and the details you include to respond to product questions. The optional email list uses your email address to send product updates. The service also records routine application events so its operators can diagnose technical problems.</p>`;

const cleanSections = `
  <h2>Your data subject rights</h2>
  <p>You have the right to access your personal data, the right to rectification of inaccurate data and the right to erasure. You can also request restriction of processing, object to processing and exercise your right to data portability. To exercise these rights, email privacy@example.test and specify the right you wish to exercise.</p>
  <h2>Legal basis for each purpose</h2>
  <p>We process your contact details to handle support requests under Article 6(1)(b) GDPR because the processing is necessary to perform our support contract with you. We send optional product emails only on the basis of your consent under Article 6(1)(a) GDPR.</p>
  <h2>Data retention periods</h2>
  <p>We retain support messages for 90 days after closing the support request, then delete them. We keep optional email subscription details for 30 days after you unsubscribe. We retain routine application event logs for 14 days from collection.</p>
  <h2>International transfers</h2>
  <p>We transfer support ticket data outside the European Economic Area to Demo US Support Processor, our fictional cloud support processor in the United States. For this transfer, we rely on the European Commission’s Standard Contractual Clauses. Email privacy@example.test to request a copy of these safeguards.</p>
  <h2>Right to withdraw consent</h2>
  <p>You can withdraw your consent to optional product emails at any time. Use the unsubscribe link in any product email or email privacy@example.test. Withdrawal does not affect the lawfulness of processing based on consent before withdrawal.</p>
  <h2>Right to lodge a complaint</h2>
  <p>You have the right to lodge a complaint with a data protection supervisory authority where you live or work, or where the alleged infringement took place. You can contact the supervisory authority directly.</p>
  <h2>Data protection officer</h2>
  <p>Our data protection officer can be contacted at <a href="mailto:dpo@example.test">dpo@example.test</a> for questions about how ErgoVeritas Demo Services handles personal data and requests to exercise privacy rights.</p>
  <h2>Automated decision-making and profiling</h2>
  <p>In this fictional example, we use personal data for automated decision-making about eligibility for the demo programme. The system checks programme capacity and an applicant’s prior participation, and automatically defers the application when the programme is full or the applicant has already participated. A deferred applicant cannot book a slot in that round. You can contest the result and request human review by emailing privacy@example.test.</p>`;

const dirtySections = `
  <h2>About the service</h2>
  <p>We use information to run the service and deliver a better experience. We handle support messages internally and may work with organisations that help us run the demo. The same information may be useful when we review how the service is performing over time.</p>
  <h2>How we work</h2>
  <p>Our team keeps records for as long as we think is appropriate. Our partners help us provide the demo wherever they operate. The details of our arrangements change from time to time as the demo develops.</p>
  <h2>Questions</h2>
  <p>If you have questions about the service, email hello@example.test. We respond as staffing permits. We occasionally update this statement to reflect changes in the demo and encourage you to check back later.</p>
  <h2>Complaints and feedback</h2>
  <p>Send complaints about the demo to our customer support team. We handle them through our internal ticket queue.</p>
  <h2>Privacy enquiries</h2>
  <p>Write to our general support inbox at <a href="mailto:help@example.test">help@example.test</a> for questions about the service. The support team passes messages around internally as needed.</p>
  <h2>Automated decision-making</h2>
  <p>You may have rights concerning automated decision-making or profiling under applicable law. Ask customer support if you have questions about your options.</p>`;

export async function startPrivacyNoticeProcessorFixture({ origin, key, cert }) {
  if (process.env.NODE_ENV === "production" || process.env.AWS_LAMBDA_RUNTIME_API ||
    !/^https:\/\/forms-[a-f0-9]{8}\.fixture\.test:[1-9]\d{0,4}$/.test(origin) || new URL(origin).origin !== origin) {
    throw new Error("Expected the local privacy notice fixture origin");
  }
  const receipts = [];
  const server = createHttpsServer({ key, cert }, async (request, response) => {
    if (request.method !== "POST" || request.url !== "/fixture/support-handoff" || request.headers.origin !== origin ||
      request.headers["content-type"]?.split(";")[0] !== "application/x-www-form-urlencoded") {
      response.writeHead(404).end();
      return;
    }
    let body = "";
    try {
      for await (const chunk of request) {
        if (body.length + chunk.length > 100) {
          response.writeHead(413).end();
          return;
        }
        body += chunk.toString("utf8");
      }
    } catch {
      response.destroy();
      return;
    }
    if (body !== "fixture_ticket=demo-support-ticket-01") {
      response.writeHead(400).end();
      return;
    }
    receipts.push({ at: new Date().toISOString(), syntheticTicketReceived: true });
    response.writeHead(200, { "Content-Type": "application/json", "Cache-Control": "no-store" })
      .end(JSON.stringify({ accepted: true, processor: "Demo US Support Processor", modeledCountry: "US" }));
  });
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  return {
    receipts,
    url: `https://${new URL(origin).hostname}:${server.address().port}/fixture/support-handoff`,
    close: () => {
      server.closeAllConnections();
      return new Promise(resolve => server.close(resolve));
    },
  };
}

function coverageSections(clean, support, legacy) {
  return clean ? `
    <h2>Controller contact details</h2>
    <address data-fixture-controller>
      <strong>ErgoVeritas Demo Services</strong><br>
      12 Example Lane<br>
      10115 Berlin, Germany<br>
      <a href="mailto:privacy@example.test">privacy@example.test</a>
    </address>
    <h2>Current support service</h2>
    <p>The <a href="${support}">Support Status Centre</a> publishes availability for the demo support desk. The status page is available without an account.</p>
    <h2>Page delivery diagnostics</h2>
    <p>When you open a demo page, the browser loads a first-party diagnostics marker. The receiving server sees the request time and connection IP address to check whether the page rendered.</p>
    <h2>Social media links</h2>
    <p>The ErgoVeritas Community link opens a simulated social media page only when you follow it. The destination receives connection information such as your IP address when it loads. The demo does not embed a social media feed.</p>
    <h2>Legitimate interests for diagnostics</h2>
    <p>We process connection IP addresses and request timestamps for page delivery diagnostics under Article 6(1)(f) GDPR. Our legitimate interest is detecting failed page deliveries and restoring access to the support desk.</p>
    <h2>Required contact information</h2>
    <p>Providing an email address is a contractual requirement when you request support under the demo support contract. If you do not provide it, you cannot submit a support ticket and we cannot send a reply. You can still view the public status page.</p>` : `
    <h2>Live chat</h2>
    <p>We offer <a href="${legacy}">Legacy Live Chat</a> to all visitors. The chat service collects display names and messages to help visitors with product questions.</p>
    <h2>Operating the demo</h2>
    <p>Some information may be used to operate the demo or keep it running. Check this notice again when the service changes.</p>
    <h2>Legal grounds</h2>
    <p>From time to time we may rely on legitimate interests as allowed by law. Multiple legal grounds may apply to the information we use.</p>
    <h2>Information you choose to give</h2>
    <p>Some details may be needed to handle a request. You can decide what information to give us.</p>`;
}

export function createPrivacyNoticeFixture(base, reply) {
  const prefix = base + "local-privacy-notice-";
  const paths = { clean: prefix + "clean.html", dirty: prefix + "dirty.html" };
  const coverage = process.argv.includes("--privacy-notice-coverage-fixtures");
  const support = prefix + "support.html";
  const legacy = prefix + "legacy-chat.html";
  const social = prefix + "community.html";
  const diagnostics = prefix + "page-diagnostics.svg";
  const processor = process.env.ERGOVERITAS_NOTICE_FIXTURE_PROCESSOR ?? "";
  const transfer = coverage && process.argv.includes("--privacy-notice-transfer-fixtures") &&
    process.env.NODE_ENV !== "production" && !process.env.AWS_LAMBDA_RUNTIME_API &&
    /^https:\/\/forms-[a-f0-9]{8}\.fixture\.test:[1-9]\d{0,4}\/fixture\/support-handoff$/.test(processor);
  return {
    markup(variant) {
      const surfaces = coverage ? `
        <nav aria-label="Synthetic notice coverage">
          <a href="${support}">Support Status Centre</a>
          <a href="${social}">ErgoVeritas Community</a>
        </nav>
        <img src="${diagnostics}" width="1" height="1" alt="">` : "";
      return `<p><a href="${paths[variant]}">Privacy notice</a></p>${surfaces}`;
    },
    handle(request, response, url) {
      if (request.method !== "GET") return false;
      if (coverage && url.pathname === diagnostics) {
        return reply(request, response, 200, "image/svg+xml",
          '<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"></svg>');
      }
      if (coverage && url.pathname === support) {
        return reply(request, response, 200, "text/html; charset=utf-8",
          '<!doctype html><html lang="en"><title>Support Status Centre</title><h1>Support Status Centre</h1><p>Demo support is available.</p></html>');
      }
      if (coverage && url.pathname === legacy) {
        return reply(request, response, 404, "text/html; charset=utf-8",
          '<!doctype html><html lang="en"><title>Retired fixture route</title><h1>Legacy Live Chat was retired</h1></html>');
      }
      if (coverage && url.pathname === social) {
        return reply(request, response, 200, "text/html; charset=utf-8",
          '<!doctype html><html lang="en"><title>ErgoVeritas Community</title><h1>Simulated social media page</h1></html>');
      }
      const variant = Object.keys(paths).find(key => paths[key] === url.pathname);
      if (!variant) return false;
      const clean = variant === "clean";
      const extra = coverage ? coverageSections(clean, support, legacy) : "";
      const handoff = transfer && request.headers.host?.split(":")[0] === new URL(processor).hostname ? `
        <form aria-label="Synthetic support handoff" method="post" action="${processor}">
          <input type="hidden" name="fixture_ticket" value="demo-support-ticket-01">
          <button type="submit">Send synthetic ticket</button>
        </form>` : "";
      return reply(request, response, 200, "text/html; charset=utf-8",
        `<!doctype html><html lang="en"><meta charset="utf-8"><title>Privacy notice | ErgoVeritas demo</title>
        <main><h1>Privacy notice</h1>${sharedSections}${clean ? cleanSections : dirtySections}${extra}${handoff}</main></html>`);
    },
  };
}
import { createServer as createHttpsServer } from "node:https";
