/* Geraetewechsel-Animation. playDeviceTransfer({ me: "new" | "old", newKind: "laptop" | "phone" }) -> Promise */
(function () {
  const css = `
  .dt-over{position:fixed;inset:0;z-index:99999;background:#007A62;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text","Segoe UI",sans-serif;animation:dtfade .4s ease}
  @keyframes dtfade{from{opacity:0}}
  .dt-logo{width:54px;height:92px;object-fit:contain;filter:brightness(0) invert(1);opacity:0;transform:scale(.4);animation:dtpop .7s cubic-bezier(.2,1.4,.4,1) .2s forwards}
  @keyframes dtpop{to{opacity:1;transform:scale(1)}}
  .dt-over h1{font-size:24px;margin-top:18px}.dt-st{font-size:14px;color:#ffffffb0;margin-top:8px;min-height:20px}
  .dt-stage{position:relative;width:314px;height:190px;margin-top:28px}
  .dt-dev{position:absolute;border:4px solid #fff;background:#00684F;display:grid;place-items:center;transition:left 1s cubic-bezier(.2,.9,.3,1),opacity .6s,filter .8s,border-color .8s,box-shadow .8s}
  .dt-dev img{width:20px;height:32px;object-fit:contain;filter:brightness(0) invert(1)}
  .dt-dev small{position:absolute;bottom:8px;font-size:10px;color:#ffffffaa;white-space:nowrap}
  .dt-phone{width:80px;height:146px;top:22px;border-radius:18px}
  .dt-phone:before{content:"";position:absolute;top:6px;width:24px;height:4px;border-radius:9px;background:#fff6}
  .dt-laptop{width:124px;height:84px;top:50px;border-radius:9px}
  .dt-laptop:after{content:"";position:absolute;left:-12px;right:-12px;bottom:-12px;height:9px;border-radius:0 0 11px 11px;background:#fff}
  .dt-dots{position:absolute;top:92px;left:0;right:0;height:10px;opacity:0;transition:opacity .4s}
  .dt-dots i{position:absolute;top:0;width:8px;height:8px;border-radius:50%;background:#fff;opacity:0}
  .dt-check{position:absolute;left:50%;top:50%;width:60px;height:60px;margin:-30px 0 0 -30px;border-radius:50%;background:#fff;display:grid;place-items:center;transform:scale(0);transition:transform .5s cubic-bezier(.2,1.5,.4,1) .1s;z-index:3}
  .dt-check svg{width:30px;height:30px;stroke:#007A62;stroke-width:4;fill:none;stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:40;stroke-dashoffset:40;transition:stroke-dashoffset .5s ease .5s}
  .dt-done .dt-check{transform:scale(1)}.dt-done .dt-check svg{stroke-dashoffset:0}
  .dt-bar{width:230px;height:8px;border-radius:9px;background:#ffffff22;margin-top:26px;overflow:hidden}.dt-bar i{display:block;height:100%;width:0;border-radius:9px;background:#fff;box-shadow:0 0 14px #ffffff99;transition:width .35s ease}
  .dt-note{margin-top:24px;font-size:13px;color:#ffffffcc;text-align:center;padding:0 30px;line-height:1.5;opacity:0;transition:opacity .6s ease .8s}.dt-done .dt-note{opacity:1}`;
  const steps = ["Übertragung wird gestartet", "Gerät wird verbunden", "Zugang wird übertragen", "Altes Gerät wird abgemeldet"];
  window.playDeviceTransfer = function (opts) {
    opts = opts || {};
    const me = opts.me === "old" ? "old" : "new", kind = opts.newKind === "phone" ? "phone" : "laptop";
    return new Promise((resolve) => {
      if (!document.getElementById("dt-style")) { const st = document.createElement("style"); st.id = "dt-style"; st.textContent = css; document.head.appendChild(st); }
      const logo = opts.logo || "/assets/haviko-chair.png";
      const over = document.createElement("div"); over.className = "dt-over";
      const nw = kind === "laptop" ? 124 : 80;
      over.innerHTML = `<img class="dt-logo" src="${logo}" alt=""><h1>Gerät wird gewechselt</h1><div class="dt-st">${steps[0]}</div>
        <div class="dt-stage"><div class="dt-dev dt-phone" style="left:117px"><img src="${logo}" alt=""><small>${me === "old" ? "Dieses Gerät" : "Altes Gerät"}</small></div>
        <div class="dt-dots">${[0,1,2,3,4].map((i) => `<i style="left:${104 + i * 20}px"></i>`).join("")}</div>
        <div class="dt-dev dt-${kind}" style="left:330px;opacity:0"><img src="${logo}" alt=""><small>${me === "new" ? "Dieses Gerät" : (kind === "laptop" ? "Browser" : "Neues Gerät")}</small></div>
        <div class="dt-check"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></div></div>
        <div class="dt-bar"><i></i></div>
        <div class="dt-note">${me === "new" ? "Dein Zugang ist jetzt auf diesem Gerät.<br>Das alte Gerät wurde abgemeldet." : "Dein Zugang ist jetzt auf dem neuen Gerät.<br>Dieses Gerät wurde abgemeldet."}</div>`;
      document.body.appendChild(over);
      const [oldD, newD] = over.querySelectorAll(".dt-dev"), dots = over.querySelector(".dt-dots"), bar = over.querySelector(".dt-bar i"), st = over.querySelector(".dt-st"), h1 = over.querySelector("h1");
      setTimeout(() => { oldD.style.left = "14px"; newD.style.opacity = "1"; newD.style.left = (314 - 14 - nw) + "px"; }, 1200);
      setTimeout(() => { dots.style.opacity = "1"; dots.querySelectorAll("i").forEach((x, i) => x.animate([{ opacity: 0, transform: "translateX(-8px)" }, { opacity: 1, transform: "translateX(0)" }, { opacity: 0, transform: "translateX(8px)" }], { duration: 1000, delay: i * 160, iterations: Infinity })); }, 2200);
      setTimeout(() => {
        let p = 0, k = 0;
        (function tick() {
          p = Math.min(100, p + (Math.random() < 0.25 ? 0 : Math.random() * 14)); bar.style.width = p + "%";
          if (p > 25 && k < 1) { k = 1; st.textContent = steps[1]; } if (p > 55 && k < 2) { k = 2; st.textContent = steps[2]; } if (p > 82 && k < 3) { k = 3; st.textContent = steps[3]; }
          if (p < 100) setTimeout(tick, 180 + Math.random() * 320);
          else setTimeout(() => { dots.style.opacity = "0"; oldD.style.filter = "grayscale(1) brightness(.6)"; oldD.style.borderColor = "#ffffff55"; h1.textContent = "Gerät gewechselt"; st.textContent = "Fertig"; over.classList.add("dt-done"); setTimeout(() => { over.remove(); resolve(); }, 2600); }, 300);
        })();
      }, 1400);
    });
  };
})();
