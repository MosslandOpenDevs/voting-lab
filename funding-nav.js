(() => {
  const menu = document.querySelector("#labs");
  const trigger = menu.querySelector("summary");
  const nav = menu.querySelector("nav");
  const pages = [
    ["index.html", "순위 투표", "Ranked ballots", "順位投票"],
    ["dao.html", "DAO 투표", "DAO votes", "DAO投票"],
    ["commons.html", "영국 하원", "UK Commons", "英国下院"],
    ["replay.html", "집계 비교", "Replay", "集計比較"],
    ["evidence.html?case=network", "참여 실험", "Sandbox", "参加実験"],
    ["funds.html", "공용 예산", "Funding", "共通予算"],
    ["milestone.html", "단계별 지급", "Milestones", "段階別の支払い"],
  ];
  function render() {
    const lang = document.documentElement.lang;
    const i = { ko: 1, en: 2, ja: 3 }[lang] || 2;
    trigger.textContent = ["", "실험 목록", "Experiments", "実験一覧"][i];
    nav.ariaLabel = trigger.textContent;
    nav.replaceChildren(...pages.map(row => {
      const a = document.createElement("a");
      const file = row[0];
      const funding = file === "funds.html" || file === "milestone.html";
      a.href = file + (funding ? "?lang=" : "#") + lang;
      a.textContent = row[i];
      if (a.pathname === location.pathname) a.setAttribute("aria-current", "page");
      return a;
    }));
  }
  render();
  new MutationObserver(render).observe(document.documentElement, {
    attributes: true, attributeFilter: ["lang"],
  });
  document.addEventListener("click", e => {
    if (!menu.contains(e.target)) menu.open = false;
  });
  menu.addEventListener("keydown", e => {
    if (e.key === "Escape" && menu.open) {
      menu.open = false;
      trigger.focus();
    }
  });
  menu.addEventListener("focusout", e => {
    if (e.relatedTarget && !menu.contains(e.relatedTarget)) menu.open = false;
  });
  window.addEventListener("pageshow", () => { menu.open = false; });
})();
