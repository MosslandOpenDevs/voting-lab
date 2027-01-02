// Language, page links and small helpers shared by the labs. State lives
// in the hash, so links are complete and work when opened from a folder.
const $ = (id) => document.getElementById(id);
const languages = { ko: "한국어", en: "English", ja: "日本語" };
const tr = (ko, en, ja) => ({ ko, en, ja })[site.lang];
// Korean particles depend on how the last digit of a number is read.
const josa = (n, closed, open) => n + (/[013678]$/.test(n) ? closed : open);
const ro = (n) => n + (/[036]$/.test(n) ? "으로" : "로");
const more = document.createElement("details");
more.id = "experiments";
const extraLabel = document.createElement("summary");
const extraLinks = document.createElement("div");
const evidenceLink = document.createElement("a");
evidenceLink.href = "evidence.html?case=network";
if (location.pathname.endsWith("/evidence.html")) {
  evidenceLink.setAttribute("aria-current", "page");
  extraLabel.classList.add("selected");
}
const fundsLink = document.createElement("a");
fundsLink.href = "funds.html";
const milestoneLink = document.createElement("a");
milestoneLink.href = "milestone.html";
extraLinks.append(evidenceLink, fundsLink, milestoneLink, $("purpose"));
more.append(extraLabel, extraLinks);
$("pages").append(more);
document.addEventListener("click", e => {
  if (!more.contains(e.target)) more.open = false;
});
document.addEventListener("keydown", e => {
  if (e.key === "Escape" && more.open) {
    more.open = false;
    extraLabel.focus();
  }
});
more.addEventListener("focusout", e => {
  if (e.relatedTarget && !more.contains(e.relatedTarget)) more.open = false;
});
const compactNav = matchMedia("(max-width: 499px)");
function fitNavigation() {
  for (const a of document.querySelectorAll("#pages > a")) {
    a.textContent = compactNav.matches ? a.dataset.brief : a.ariaLabel;
  }
}
compactNav.addEventListener("change", fitNavigation);
const shortNames = {
  "index.html": ["순위", "Ballots", "順位"],
  "dao.html": ["DAO", "DAO", "DAO"],
  "commons.html": ["하원", "UK", "下院"],
  "replay.html": ["비교", "Replay", "比較"],
};
const pages = {
  "milestone.html": ["단계별 지급", "Milestones", "段階別の支払い"],
  "funds.html": ["공용 예산", "Funding", "共通予算"],
  "evidence.html?case=network":["참여 실험","Sandbox","参加実験"],
  "replay.html": ["집계 비교", "Replay", "集計比較"],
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
    extraLabel.textContent = tr("더보기", "More", "その他");
    const essay = $("purpose");
    essay.href = tr("why-ko.html", "why.html?lang=en", "why-ja.html");
    essay.textContent = tr("공개 이유", "About", "公開の理由");
    essay.title = tr("왜 오픈소스인가", "Why open source?", "公開する理由");
    const entry=$("tryEvidence");
    if(entry){
      entry.href="evidence.html?case=network#"+site.lang;
      entry.textContent=tr("참여 실험 → 통신망 분배 비율을 바꾸고 DAO 참여와 가상 체험권도 살펴보세요.","Sandbox → Adjust network rewards, explore DAO participation and try a mock pass.","参加実験 → 通信網の配分を変え、DAO参加と架空の体験券を試す");
    }
    for (const link of document.querySelectorAll("#pages a:not(#purpose)")) {
      const file = link === milestoneLink ? "milestone.html" : link === fundsLink ? "funds.html" : link === evidenceLink ? "evidence.html?case=network" : link.getAttribute("href").split("#")[0];
      link.textContent = tr(...pages[file]);
      link.ariaLabel = link.textContent;
      if (shortNames[file]) link.dataset.brief = tr(...shortNames[file]);
      link.href = [fundsLink, milestoneLink].includes(link) ? file+"?lang="+site.lang : file + (site.chosen ? "#" + site.lang : "");
      if (link.ariaCurrent)
        document.title = link.textContent + " · Voting Lab · Mossland";
    }
    fitNavigation();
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
