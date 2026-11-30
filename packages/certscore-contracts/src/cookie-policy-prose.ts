// Each pattern set requires cookies, an affirmative use statement, and a purpose
// or effect in the same passage. A heading or link label alone is insufficient.
const cookieProse = [
  [/\bcookies?\b/i, /\b(?:we|(?:this|our) (?:site|website)) (?:use[sd]?|set[s]?|place[s]?)\b/i, /\b(?:remember|store|maintain|keep|measure|analy[sz]e|analytics|personali[sz]e|advertis\w*|track|authenticate|preferences|sessions?)\b/i],
  [/(?:ملفات تعريف الارتباط|الكوكيز|كوكيز)/u, /(?:نستخدم|يستخدم|تستخدم|نستعمل|تستعمل)/u, /(?:لتخزين|لحفظ|لتذكر|لقياس|لتحليل|لتحسين|لتخصيص|لتتبع|تفضيلات|الإعلانات)/u],
  [/\bcookies?\b/i, /\b(?:nous (?:utilisons|déposons)|(?:ce|notre) site (?:utilise|dépose))\b/i, /(?:mémoris|préférences|mesur|analys|personnalis|publicit|session)/i],
  [/\bcookies?\b/i, /\b(?:wir (?:verwenden|nutzen|setzen)|(?:diese|unsere) (?:website|webseite) (?:verwendet|nutzt|setzt))\b/i, /(?:speicher|präferenzen|einstellungen|messung|analys|personalisier|werbung|sitzung)/i],
  [/\bcookies?\b/i, /\b(?:(?:utilizamos|usamos|colocamos)|(?:este|nuestro) sitio (?:utiliza|usa))\b/i, /(?:recordar|guardar|preferencias|medir|analizar|anal[ií]tic|personalizar|publicidad|publicitari|sesi[oó]n)/i],
  [/\bcookies?\b/i, /\b(?:(?:utilizamos|usamos|colocamos)|(?:este|nosso) site (?:utiliza|usa))\b/i, /(?:lembrar|guardar|preferências|medir|analisar|personalizar|publicidade|sessão)/i],
  [/\bcookies?\b/i, /\b(?:utilizziamo|usiamo|impostiamo|(?:questo|il nostro) sito (?:utilizza|usa))\b/i, /(?:ricordare|memorizzare|preferenze|misurare|analizzare|personalizzare|pubblicità|sessione)/i],
  [/\bcookies?\b/i, /\b(?:wij (?:gebruiken|plaatsen)|(?:deze|onze) website (?:gebruikt|plaatst))\b/i, /(?:onthouden|opslaan|voorkeuren|meten|analyseren|personaliseren|advertenties|sessie)/i],
  [/(?:\bcookies?\b|ciasteczk)/i, /(?:używamy|stosujemy|wykorzystujemy|nasza (?:witryna|strona) (?:używa|stosuje))/i, /(?:zapamięt|preferenc|analiz|mierzen|personaliz|reklam|sesj)/i],
  [/(?:\bcookie\b|куки)/i, /(?:мы используем|мы устанавливаем|наш сайт использует)/i, /(?:сохран|запомин|предпочтен|анализ|реклам|персонализ|сеанс)/i],
  [/çerez/i, /(?:kullanıyoruz|kullanır|yerleştiriyoruz)/i, /(?:hatırlam|saklam|tercih|ölçm|analiz|kişiselleştir|reklam|oturum)/i],
  [/(?:cookie|クッキー)/i, /(?:使用します|利用します|使用しています|利用しています|保存します)/u, /(?:記憶|設定|分析|測定|広告|セッション|パーソナライズ)/u],
  [/(?:cookie|饼干|餅乾)/i, /(?:我们|我們|本网站|本網站|本站).{0,20}(?:使用|设置|設置|儲存|存储)/u, /(?:记住|記住|保存|偏好|分析|统计|統計|广告|廣告|会话|會話|个性化|個人化)/u],
  [/(?:cookie|쿠키)/i, /(?:사용합니다|이용합니다|사용하고 있습니다|이용하고 있습니다)/u, /(?:저장|기억|환경설정|분석|측정|광고|세션|개인화)/u],
] as const;

const referenceOrDenial = /(?:\b(?:read|see|consult|visit)\s+(?:our|the)\b|\b(?:we do not|we don't|this site does not|nous n['’]|wir (?:verwenden|nutzen) keine|no (?:utilizamos|usamos)|não (?:utilizamos|usamos)|non (?:utilizziamo|usiamo)|wij gebruiken geen)\b|(?:لا|لن)\s+(?:نستخدم|يستخدم|تستخدم)|(?:不使用|未使用|使用しません|사용하지))/iu;

// A passive collection statement can establish cookie use and purpose even
// when the rest of the sentence is a long inventory of tracking technologies.
const passiveAdvertisingCookieUse =
  /^(?:typically, (?:though not always, )?)?(?:the )?(?:information|data) used for (?:interest[- ]based|targeted|personali[sz]ed) advertising (?:is|are) collected (?:through|using|via) (?:tracking technologies|automatic data collection technologies),? (?:such as|including) cookies(?=[,.;]|$)/i;

export function findEmbeddedCookieDisclosure(text: string) {
  for (const sentence of text.matchAll(/[^.!?。！？؟\n]+[.!?。！？؟]?/gu)) {
    const passage = sentence[0].trim();
    if (passage.length < 20 || referenceOrDenial.test(passage)) continue;
    const passiveUse = passiveAdvertisingCookieUse.exec(passage);
    if (passiveUse) {
      return { heading: undefined, excerpt: passage.length <= 360 ? passage : passiveUse[0] };
    }
    if (passage.length > 360) continue;
    const colon = /^[^:：]{1,120}[:：]/u.exec(passage);
    const heading = colon?.[0].slice(0, -1).trim();
    const body = colon ? passage.slice(colon[0].length).trim() : passage;
    const normalized = body.normalize("NFKC");
    if (!cookieProse.some(([cookie, use, purpose]) => {
      const cookieMatch = cookie.exec(normalized);
      const useMatch = use.exec(normalized);
      if (!cookieMatch || !useMatch) return false;
      const [first, second] = cookieMatch.index < useMatch.index ? [cookieMatch, useMatch] : [useMatch, cookieMatch];
      const between = normalized.slice(first.index + first[0].length, second.index);
      if (between.length > 55 || /[,،;；]|\b(?:and|or)\b/i.test(between)) return false;
      const purposePosition = purpose.exec(normalized)?.index;
      return purposePosition !== undefined &&
        (purposePosition < first.index || purposePosition >= second.index + second[0].length) &&
        Math.abs(cookieMatch.index - purposePosition) <= 120;
    })) continue;
    return {
      heading: heading && cookieProse.some(([cookie]) => cookie.test(heading)) ? heading : undefined,
      excerpt: body,
    };
  }
  return null;
}
