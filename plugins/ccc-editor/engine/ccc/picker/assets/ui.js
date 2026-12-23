/* CCC Style Menu: delovi zajednički za obe strane (PLAN §30.17). */
window.CCC = (function () {
  const esc = (s) => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const reduced = () => !!window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Koliko traje izrada, po formatu i dužini snimka (stvarna merenja testova, PLAN §18, §30.15). Proveriti u svakom
  // skenu Style Menu-a, zajedno sa FAQ-om u help.json.
  const EDIT_TIME = {
    basic: [[90, "10 to 15"], [180, "15 to 25"], [Infinity, "20 to 35"]],
    explainer: [[60, "15 to 30"], [120, "20 to 40"], [240, "35 to 60"], [Infinity, "50 to 90"]],
    visual: [[60, "30 to 45"], [120, "40 to 65"], [240, "60 to 90"], [Infinity, "75 to 120"]],
  };
  // kind: raspored formata (full, split, dynamic, explainer) ili true/false (vizuali ili ne)
  const editTime = (kind, dur) => { const k = kind === "explainer" ? kind : kind && kind !== "full" ? "visual" : "basic";
    return !dur ? { basic: "10 to 20", visual: "30 to 65", explainer: "15 to 40" }[k] : EDIT_TIME[k].find(([max]) => dur <= max)[1]; };

  // Primer (video) koji nije stigao (pao zahtev, CCC 19.11.: crni primeri) → još 3 pokušaja, pa ostaje slika.
  function retryVideo(v, left = 3) {
    v.addEventListener("error", () => {
      if (left-- <= 0) return;
      setTimeout(() => { const src = v.getAttribute("src"); if (!src) return; v.removeAttribute("src"); v.load(); v.src = src; v.play().catch(() => {}); }, 400 * (3 - left));
    });
  }

  /* Meni zna da je zatvoren (QA 0.8.0, P1-30): server se gasi posle roka ili izbora. Stranica to proveri na 5 s i pokaže
     jasnu poruku umesto dugmeta koje "ne radi". */
  let done = false, fails = 0;
  function closed() {
    if (done || document.getElementById("ccc-closed")) return;
    const d = document.createElement("div");
    d.id = "ccc-closed";
    d.setAttribute("role", "alertdialog");
    d.style.cssText = "position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.86);backdrop-filter:blur(10px);display:grid;place-items:center;text-align:center;padding:24px";
    d.innerHTML = `<div style="max-width:460px"><p style="font:800 28px/1.2 var(--head);margin:0 0 12px">This menu has closed</p>
      <p style="color:var(--soft);font-size:16.5px;margin:0">Go back to Claude and say “open the style menu again”.</p></div>`;
    document.body.appendChild(d);
  }
  setInterval(() => {
    if (done) return;
    fetch("/api/ping", { cache: "no-store" }).then(r => { fails = r.ok ? 0 : fails + 1; if (fails >= 2) closed(); }).catch(() => { if (++fails >= 2) closed(); });
  }, 5000);
  return { esc, reduced, editTime, retryVideo, closed, finish: () => { done = true; } };
})();
