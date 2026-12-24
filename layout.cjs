// What every page must keep in each language and at each width: no sideways
// scrolling, nothing past the page margin, targets of 40 pixels, body type of
// 13 pixels or more and no words left over from another language.
const assert = require("node:assert/strict");
const foreign = {
  ko: /[ぁ-んァ-ヶ]/,
  en: /[가-힣ぁ-んァ-ヶ一-龥]/,
  ja: /[가-힣]/,
};
module.exports = async (page, lang, label) => {
  const found = await page.evaluate(() => {
    const visible = (e) => e.checkVisibility() && !e.matches(".spoken");
    const edge = document.querySelector("main");
    const limit =
      edge.getBoundingClientRect().right -
      parseFloat(getComputedStyle(edge).paddingRight);
    const name = (e) =>
      `${e.localName} ${e.id || e.className || e.textContent.trim()}`;
    const problems = [];
    if (document.documentElement.scrollWidth > innerWidth)
      problems.push("page scrolls sideways");
    for (const e of document.querySelectorAll("body *")) {
      // The bars of #history repeat a list that has full-size rows.
      if (!visible(e) || e.closest("pre, svg, script, #history")) continue;
      const { width, height, right } = e.getBoundingClientRect();
      // Half the handle of a slider may reach into the margin.
      const reach =
        e.type === "range" || parseFloat(getComputedStyle(e).marginRight) < 0;
      if (
        width &&
        right > limit + 1.5 &&
        !reach &&
        e.closest("main *, header *")
      )
        problems.push(`${name(e)} ends ${right - limit}px past the margin`);
      if (
        e.matches("a, button, select, input, summary") &&
        width &&
        (height < 40 || width < 40) &&
        !e.closest("p, td")
      )
        problems.push(`${name(e)} is ${width}x${height}`);
      const own = [...e.childNodes].some(
        (n) => n.nodeType === 3 && n.data.trim(),
      );
      if (own && parseFloat(getComputedStyle(e).fontSize) < 13)
        problems.push(`${name(e)} has small type`);
    }
    const copy = document.body.cloneNode(true);
    copy.querySelector("#language").remove();
    for (const e of copy.querySelectorAll("script")) e.remove();
    const labels = [...copy.querySelectorAll("[aria-label], [title]")].map(
      (e) => `${e.ariaLabel} ${e.title}`,
    );
    return { problems, text: copy.textContent + labels.join(" ") };
  });
  assert.deepEqual(found.problems, [], label);
  assert.doesNotMatch(found.text, foreign[lang], label);
};
