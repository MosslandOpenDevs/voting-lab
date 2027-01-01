(() => {
  "use strict";
  const byId = (id) => document.getElementById(id);
  const root = document.documentElement;
  const lang = root.lang;
  const tr = (ko, en, ja) => ({ko, en, ja})[lang];
  const set = (id, value) => { byId(id).textContent = value; };
  const buttons = (id) => Array.from(byId(id).querySelectorAll("button[data-v]"));
  const select = (id, value) => {
    for (const el of buttons(id)) el.setAttribute("aria-pressed", String(el.dataset.v === String(value)));
  };
  function bindOptions(id, onSelect) {
    for (const b of buttons(id)) b.addEventListener("click", () => {
      select(id, b.dataset.v);
      onSelect(b.dataset.v);
    });
  }
  const media = matchMedia("(prefers-color-scheme: dark)");
  const theme = byId("theme");
  const dark = () => root.dataset.theme ? root.dataset.theme === "dark" : media.matches;
  const setTheme = () => theme.setAttribute("aria-pressed", String(dark()));
  setTheme();
  theme.onclick = () => {
    root.dataset.theme = dark() ? "light" : "dark";
    setTheme();
    try { localStorage.setItem("moss.essay.theme", root.dataset.theme); } catch {}
  };
  media.addEventListener("change", setTheme);
  const contents = document.querySelector("aside details");
  contents.querySelectorAll("a").forEach((a) => {
    a.addEventListener("click", () => { contents.open = false; });
  });
  const toc = Array.from(document.querySelectorAll("aside nav ol a"));
  const sections = toc.map((a) => byId(a.hash.slice(1)));
  const langLinks = Array.from(document.querySelectorAll(".languages a"));
  let prior = "";
  let pending = false;
  function measure() {
    pending = false;
    let id = "";
    const top = Math.min(185, innerHeight * .28);
    for (const section of sections) if (section.getBoundingClientRect().top <= top) id = section.id;
    if (id !== prior) {
      for (const a of toc) {
        if (a.hash === "#" + id) a.setAttribute("aria-current", "location");
        else a.removeAttribute("aria-current");
      }
      for (const a of langLinks) a.hash = id;
      prior = id;
    }
    const distance = Math.max(1, root.scrollHeight - innerHeight);
    byId("progress").style.transform = "scaleX(" + Math.max(0, Math.min(1, scrollY / distance)) + ")";
  }
  function queue() {
    if (!pending) { pending = true; requestAnimationFrame(measure); }
  }
  window.addEventListener("scroll", queue, {passive: true});
  window.addEventListener("resize", queue);
  window.addEventListener("load", queue);
  // Ballot and wallet counts come from the same functions as the demos.
  const ruleInfo = {
    plurality: tr("1순위로 적은 후보만 센다.","Only first choices count.","1位だけを数える。"),
    runoff: tr("C가 탈락하면 C를 택한 두 표는 각자의 다음 선택으로 넘어간다.","C drops out. The two ballots for C go to their next choices.","Cが外れると、Cの2票はそれぞれ次の候補に移る。"),
    pairwise: tr("C는 A와 B를 각각 이긴다. 각 표에서 두 후보 중 위에 있는 쪽이 한 표를 얻는다.","C beats A and B separately. In each pairing, a ballot goes to the higher-ranked candidate.","CはAにもBにも勝つ。二つの候補のうち、上位に書かれたほうに1票が入る。")
  };
  function scenario(name, params) {
    const a=byId(name).querySelector(".go");
    const url=new URL(a.href);
    url.hash=new URLSearchParams({lang,...params}).toString();
    a.href=url.href;
  }
  function showCount(method) {
    const flip = byId("flip").checked;
    const votes=flip ? "4ACB.3BCA.1CBA.1CAB" : "4ACB.3BCA.2CBA";
    const ballots=parseBallots(votes,"ABC");
    const order=ballots.flatMap(({ranking,count}) => Array(count).fill(ranking));
    const result=countElection({candidates:"ABC",ballots},method);
    const rounds=method==="pairwise" ? result.rounds.slice(1) : result.rounds.slice(-1);
    Array.from(byId("tickets").children).forEach((ticket,index) => {
      ticket.replaceChildren(ticket.firstElementChild);
      ticket.classList.toggle("marked",flip && index===8);
      const letters=order[index].split("");
      for (const candidate of letters) {
        const chip=document.createElement("i");
        chip.textContent=candidate;
        chip.className=candidate.toLowerCase();
        const counted=rounds.some(({totals}) =>
          letters.find((v) => Object.hasOwn(totals,v)) === candidate);
        chip.classList.toggle("on",counted);
        ticket.append(chip);
      }
    });
    const lines=byId("countLine");
    lines.replaceChildren();
    for (const round of rounds) {
      const row=document.createElement("div");
      lines.append(row);
      for (const [id,count] of Object.entries(round.totals)) {
        const piece=document.createElement("b");
        piece.textContent=id+" · "+count;
        piece.style.width=(100*count/order.length)+"%";
        piece.style.background="var(--"+id.toLowerCase()+")";
        row.append(piece);
        if(!matchMedia("(prefers-reduced-motion: reduce)").matches) {
          piece.animate([{opacity:.62,transform:"translateY(3px)"},{opacity:1,transform:"none"}], {duration:245,easing:"ease-out"});
        }
      }
    }
    const winner=result.winner;
    set("win",tr("채택된 안은 "+winner,winner+" wins",winner+"が勝つ"));
    set("score",ruleInfo[method]);
    scenario("ballot",{votes,rule:method});
  }
  bindOptions("rules",showCount);
  byId("flip").onchange=()=>showCount(byId("rules").querySelector('[aria-pressed="true"]').dataset.v);
  showCount("plurality");

  function compareWallets(n) {
    const wallets=Number(n);
    const owners=[10000,100,100,100,100].map((power,i)=>({power,choice:i?"B":"A",delegate:i}));
    const accounts=splitWallets(owners,wallets);
    const capped=simulate(accounts,100,50)[3];
    const each=String(10000/wallets).replace(/\B(?=(\d{3})+(?!\d))/g,",");
    set("holder",tr("1명 · "+each+"단위 × "+wallets,
      "1 person · "+each+" units × "+wallets, "1人・"+each+" × "+wallets));
    for (const id of ["aWallets","bWallets"]) byId(id).replaceChildren();
    accounts.forEach(({choice},i) => {
      const el=document.createElement("i");
      el.className=choice.toLowerCase();
      el.textContent=capped.weights[i];
      byId(el.className+"Wallets").append(el);
      if(!matchMedia("(prefers-reduced-motion: reduce)").matches) {
        el.animate([{opacity:.5,transform:"translateY(6px)"},{opacity:1,transform:"none"}],{duration:220,delay:24*i,fill:"both"});
      }
    });
    set("aScore",capped.A);
    set("bScore",capped.B);
    const w=capped.winner;
    set("walletScore","A "+capped.A+" · B "+capped.B+"   →   "+tr(w+" 승리",w+" wins",w+"が勝つ"));
    scenario("wallet",{accounts:"10000A.100B.100B.100B.100B",rule:"capped",wallets,cap:100,quorum:50});
  }
  bindOptions("wallets",compareWallets);
  compareWallets(1);
  measure();
})();
