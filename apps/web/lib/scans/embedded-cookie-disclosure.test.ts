import assert from "node:assert/strict";
import test from "node:test";
import { findEmbeddedCookieDisclosure } from "./embedded-cookie-disclosure";

test("matches affirmative cookie disclosures across languages", () => {
  const passages = [
    "We use cookies to remember your preferences.",
    "تستخدم هذه الصفحة الكوكيز لحفظ تفضيلات الزوار.",
    "Nous utilisons des cookies pour mémoriser vos préférences.",
    "Wir verwenden Cookies, um Ihre Einstellungen zu speichern.",
    "Utilizamos cookies para recordar tus preferencias.",
    "Utilizamos cookies para lembrar suas preferências.",
    "Utilizziamo i cookie per memorizzare le tue preferenze.",
    "Wij gebruiken cookies om uw voorkeuren te onthouden.",
    "Używamy plików cookie, aby zapamiętać Twoje preferencje.",
    "Мы используем файлы cookie для сохранения ваших предпочтений.",
    "Tercihlerinizi hatırlamak için çerez kullanıyoruz.",
    "設定を記憶するためにクッキーを使用します。",
    "我们使用 Cookie 来记住您的偏好设置。",
    "환경설정을 기억하기 위해 쿠키를 사용합니다.",
  ];
  for (const excerpt of passages) {
    assert.equal(findEmbeddedCookieDisclosure(excerpt)?.excerpt, excerpt);
  }
});

test("returns the retained heading and original passage", () => {
  const excerpt = "تستخدم هذه الصفحة الكوكيز لحفظ تفضيلات الزوار.";
  assert.deepEqual(findEmbeddedCookieDisclosure(`الكوكيز وإعدادات الشبكة: ${excerpt}`), {
    heading: "الكوكيز وإعدادات الشبكة",
    excerpt,
  });
});

test("retains the cookie use and advertising purpose from a long passive disclosure", () => {
  const excerpt = "Typically, though not always, the information used for interest-based advertising is collected through tracking technologies, such as cookies";
  const passage = `${excerpt}, web beacons or pixels, embedded scripts, mobile SDKs, location-identifying technologies, and similar technology, which recognize the device you are using and collect information, including clickstream information, browser type, time and date you visited the site, device ID or AdID, geolocation, and other information.`;
  assert.equal(findEmbeddedCookieDisclosure(passage)?.excerpt, excerpt);

  const short = "Data used for targeted advertising are collected using tracking technologies including cookies.";
  assert.equal(findEmbeddedCookieDisclosure(short)?.excerpt, short);
});

test("headings, referrals, denials and unrelated uses do not qualify", () => {
  const cases = [
    "Cookie disclosure: read our cookie policy for more information.",
    "We use cookies.",
    "We do not use cookies to track visitors.",
    "We use analytics to measure traffic and our cookie policy is available.",
    "We use analytics, and cookies are covered elsewhere.",
    "If information used for targeted advertising is collected through tracking technologies, such as cookies, your settings may apply.",
    "Information used for targeted advertising is not collected through tracking technologies, such as cookies.",
    "Information used for targeted advertising is collected through tracking technologies, such as pixels. Cookies are covered elsewhere.",
    "Consulte nuestra política de cookies para más información.",
    "No utilizamos cookies para analizar tus visitas.",
    "لا نستخدم الكوكيز لتتبع تفضيلات الزوار.",
    "我们不使用 Cookie 来分析访问活动。",
  ];
  for (const text of cases) assert.equal(findEmbeddedCookieDisclosure(text), null, text);
});
