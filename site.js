// Language, page links and small helpers shared by the three labs. State lives
// in the hash, so links are complete and work when opened from a folder.
const $ = (id) => document.getElementById(id);
const languages = { ko: "한국어", en: "English", ja: "日本語" };
const tr = (ko, en, ja) => ({ ko, en, ja })[site.lang];
// Korean particles depend on how the last digit of a number is read.
const josa = (n, closed, open) => n + (/[013678]$/.test(n) ? closed : open);
const ro = (n) => n + (/[036]$/.test(n) ? "으로" : "로");
const pages = {
  "index.html": ["순위 투표", "Ranked ballots", "順位投票"],
  "dao.html": ["DAO 투표", "DAO votes", "DAO投票"],
  "commons.html": ["영국 하원", "UK Commons", "英国下院"],
};
const site = {
  lang: "en",
  // True once the visitor has asked for a language, by link or by menu.
  chosen: false,
  onchange() {},
  params() {
    const raw = location.hash.slice(1);
    // Earlier links carry only a language: #en
    return new URLSearchParams(languages[raw] ? { lang: raw } : raw);
  },
  // The address of what is on screen. A language on its own stays short.
  link(params) {
    const state = new URLSearchParams(params).toString();
    const lang = site.chosen ? site.lang : "";
    const hash = state && lang ? `lang=${lang}&${state}` : state || lang;
    return location.href.split("#")[0] + (hash && "#" + hash);
  },
  // Browsers limit how often the address may change, so a drag writes once.
  remember(params) {
    clearTimeout(site.timer);
    site.pending = () => {
      site.pending = undefined;
      history.replaceState(null, "", site.link(params));
    };
    site.timer = setTimeout(() => site.pending?.(), 200);
  },
  copy: (button, params) => site.copyText(button, site.link(params)),
  async copyText(button, text) {
    try {
      await navigator.clipboard.writeText(text);
      button.textContent = tr("복사했습니다", "Copied", "コピーしました");
      setTimeout(() => (button.textContent = button.dataset.label), 1800);
    } catch {
      prompt(tr("복사하세요", "Copy this", "コピーしてください"), text);
    }
  },
  // The language of the link, else of the browser. Links of the other
  // Mossland sites carry it as ?lang=ko.
  read() {
    const asked =
      site.params().get("lang") ??
      new URLSearchParams(location.search).get("lang");
    site.chosen = asked in languages;
    site.lang = site.chosen
      ? asked
      : (navigator.languages
          .map((tag) => tag.slice(0, 2).toLowerCase())
          .find((code) => code in languages) ?? "en");
    site.apply();
  },
  apply() {
    document.documentElement.lang = site.lang;
    const menu = $("language");
    menu.value = site.lang;
    menu.setAttribute("aria-label", tr("언어", "Language", "言語"));
    document.querySelector(".repo").textContent = tr(
      "GitHub에서 소스 보기",
      "Source on GitHub",
      "GitHubでソースを見る",
    );
    const essay = $("purpose");
    essay.href = tr("why-ko.html", "why.html?lang=en", "why-ja.html");
    essay.textContent = tr("공개 이유", "About", "公開の理由");
    essay.title = tr("왜 오픈소스인가", "Why open source?", "公開する理由");
    for (const link of document.querySelectorAll("#pages a:not(#purpose)")) {
      const file = link.getAttribute("href").split("#")[0];
      link.textContent = tr(...pages[file]);
      link.href = file + (site.chosen ? "#" + site.lang : "");
      if (link.ariaCurrent)
        document.title = link.textContent + " · Voting Lab · Mossland";
    }
  },
};
{
  const menu = $("language");
  for (const [code, name] of Object.entries(languages))
    menu.add(new Option(name, code));
  menu.onchange = () => {
    site.lang = menu.value;
    site.chosen = true;
    site.apply();
    site.onchange();
  };
  site.read();
}
