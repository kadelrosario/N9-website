// Shared by the homepage and the product page: product pictures and the Bag panel.
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const local = src => src.startsWith("http") ? src : "saved-products/" + src;

// One product image: saved outline, zoom, color filter and tint.
function view(image, alt) {
  const box = el("div", "view");
  (image.parts || [image]).forEach((part, i) => {
    const pic = el("div", "pic" + (image.parts ? " part" : part.clip ? " traced" : "")), img = el("img");
    img.loading = "lazy"; img.alt = i ? "" : alt; img.src = local(image.small);
    if (part.clip) img.style.clipPath = part.clip; if (part.blend || (image.parts && !part.clip)) pic.classList.add("blend");
    if (part.ratio) pic.style.aspectRatio = part.ratio;
    if (image.parts && part.ratio < .854) pic.classList.add("tall");
    if (part.zoom) { const [x, y, z] = part.zoom; pic.style.transform = `translate(${(50 - x) * z + (part.dx || 0)}%, ${(50 - y) * z}%) scale(${z})`; }
    if (image.filter) img.style.filter = image.filter;
    pic.append(img);
    if (image.tint) { const t = el("span", "tint"); t.style.background = image.tint; if (part.clip) t.style.clipPath = part.clip; else t.style.mask = `url("${local(image.small)}") center / 100% 100%`; pic.append(t); }
    box.append(pic);
  });
  return box;
}

// The bag: one entry per piece, kept until the browser tab is closed. Newest last.
let bag = [];
const readBag = () => { try { bag = JSON.parse(sessionStorage.getItem("n9-bag")) || []; } catch { bag = []; } };
const showBag = () => { document.querySelector("#bag").textContent = `Bag [${bag.length}]`; };
const saveBag = () => { sessionStorage.setItem("n9-bag", JSON.stringify(bag)); showBag(); };
const addToBag = item => { bag.push(item); saveBag(); };

{
  const CODES = {}; // discount codes and their percent off, for example { WELCOME10: 10 }. None yet.
  const money = n => "$" + n.toLocaleString("en-US", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 });
  const icon = (path, size, box = 24) => `<svg width="${size}" height="${size}" viewBox="0 0 ${box} ${box}" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">${path}</svg>`;

  const panel = el("dialog", "bag");
  panel.tabIndex = -1;
  panel.setAttribute("aria-labelledby", "bag-title");
  panel.innerHTML = `
    <div class="bag-top"><h2 id="bag-title">Your Bag</h2><button class="bag-close" type="button" aria-label="Close bag">${icon('<path d="M4 4 20 20M20 4 4 20"/>', 18)}</button></div>
    <p class="bag-empty" hidden></p>
    <ul class="bag-list"></ul>
    <section class="bag-like"><h3>You might like</h3><ul class="bag-track"></ul>
      <div class="bag-pages"><button type="button" aria-label="Previous products">${icon('<path d="M15 4 7 12l8 8"/>', 18)}</button><span aria-live="polite"></span><button type="button" aria-label="Next products">${icon('<path d="m9 4 8 8-8 8"/>', 18)}</button></div></section>
    <div class="bag-buy">
      <section><form class="bag-code"><div class="bag-card-top"><h3>Discount Code</h3><span aria-hidden="true"></span></div><div class="bag-code-row"><input aria-label="Discount code" placeholder="Enter your discount code" autocomplete="off" maxlength="30"><button type="submit">Apply</button></div></form><p class="bag-note" role="status"></p></section>
      <section class="bag-sum"><h3>Order Summary</h3><dl><div><dt>Sub Total</dt><dd></dd></div><div><dt>Shipping</dt><dd>Calculated at checkout</dd></div><div><dt>Coupon</dt><dd></dd></div><div class="bag-total"><dt>Total</dt><dd></dd></div></dl>
        <button class="bag-pay" type="button">Checkout</button><p class="bag-note" role="status"></p></section>
    </div>`;
  document.body.append(panel);
  const part = s => panel.querySelector(s), [codeNote, payNote] = panel.querySelectorAll(".bag-note"), [subtotal, , coupon, total] = panel.querySelectorAll("dd");
  const track = part(".bag-track"), [back, next] = panel.querySelectorAll(".bag-pages button");
  let percent = 0;

  // The homepage loads the product list only when the bag needs it.
  let loading;
  const products = () => window.PRODUCTS ? Promise.resolve() : loading ??= new Promise((done, fail) => {
    const s = el("script"); s.src = "saved-products/products.js"; s.onload = done; s.onerror = () => { loading = null; s.remove(); fail(); };
    document.head.append(s);
  });
  const picture = p => { const f = el("div", "frame"); f.append(view(p.images[0], p.product_data.product_title)); return f; };

  function fill() {
    const lines = new Map(); // the same product in the same size is one line
    for (const { id, size } of bag) {
      const key = id + "|" + size, p = PRODUCTS.find(p => p.id === id);
      if (p) lines.set(key, { p, id, size, count: (lines.get(key)?.count || 0) + 1 });
    }
    const list = [...lines.values()].reverse();
    part(".bag-list").replaceChildren(...list.map(({ p, id, size, count }) => {
      const li = el("li"), text = el("div"), qty = el("div", "bag-qty"), name = p.product_data.product_title, same = b => b.id === id && b.size === size;
      const button = (cls, sign, label, act) => { const b = el("button", cls, sign); b.type = "button"; b.setAttribute("aria-label", label); b.onclick = () => { act(); saveBag(); fill(); (find(label) || panel).focus(); }; return b; };
      const less = button("", "−", `One less: ${name}, ${size}`, () => bag.splice(bag.findLastIndex(same), 1));
      less.disabled = count === 1;
      qty.append("Qty:", less, el("span", "", count), button("", "+", `One more: ${name}, ${size}`, () => bag.splice(bag.findLastIndex(same), 0, { id, size })));
      const remove = button("bag-remove", null, `Remove ${name}, ${size}`, () => { bag = bag.filter(b => !same(b)); });
      remove.innerHTML = icon('<path fill="currentColor" stroke="none" d="M9 3h6l1 2h5v2H3V5h5zM5 8.500h14L18 21H6z"/>', 15);
      qty.append(remove);
      const line = el("div", "bag-name"); line.append(el("p", "", name), el("p", "", money(Number(p.product_data.price))));
      text.append(line, el("p", "bag-size", "Size: " + size), qty);
      li.append(picture(p), text);
      return li;
    }));
    const sum = list.reduce((n, l) => n + l.p.product_data.price * l.count, 0), off = Math.round(sum * percent) / 100;
    subtotal.textContent = money(sum); coupon.textContent = (off ? "−" : "") + money(off); total.textContent = money(sum - off);
    part(".bag-buy").hidden = !list.length;
    part(".bag-list").hidden = !list.length; part(".bag-empty").hidden = !!list.length; part(".bag-empty").textContent = "Your bag is empty.";
    align();
  }
  // Prices line up with the totals below, with or without the scrollbar of the list.
  const align = () => { const l = part(".bag-list"); l.style.setProperty("--bar", Math.min(24, l.offsetWidth - l.clientWidth) + "px"); };
  addEventListener("resize", () => { if (panel.open) align(); });
  const find = label => [...panel.querySelectorAll("button:enabled")].find(b => b.getAttribute("aria-label") === label);

  // "You might like": 10 products for the same person, first from categories that are not in the bag yet.
  function suggest() {
    const inBag = bag.map(b => PRODUCTS.find(p => p.id === b.id)).filter(Boolean), kind = p => p.categories.map(c => c.name).join("|");
    const who = new Set(inBag.map(p => p.categories[0].name)), have = new Set(inBag.map(kind)), groups = new Map();
    for (const p of PRODUCTS) if ((!who.size || who.has(p.categories[0].name)) && !inBag.includes(p)) groups.set(kind(p), [...(groups.get(kind(p)) || []), p]);
    const mix = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    const order = mix([...groups]).sort((a, b) => have.has(a[0]) - have.has(b[0])).map(g => mix(g[1])), picks = [];
    for (let i = 0; picks.length < 10; i++) picks.push(order[i % order.length].pop());
    // A click opens the product's category with that product first, where a size can be chosen.
    track.replaceChildren(...picks.map(p => {
      const li = el("li"), a = el("a"), [group, type] = p.categories.map(c => c.name);
      a.href = "products.html?" + new URLSearchParams({ group, type, first: p.id });
      a.append(picture(p)); li.append(a);
      return li;
    }));
    track.scrollLeft = at = 0; count();
  }
  const pages = 3, step = () => 3 * (track.children[1].offsetLeft - track.children[0].offsetLeft);
  let at = 0, still;
  const count = () => { part(".bag-pages span").textContent = `${at + 1} of ${pages}`; };
  const turn = by => {
    if (!track.children[1]) return;
    at = (at + by + pages) % pages; count();
    track.scrollTo({ left: at * step(), behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };
  back.onclick = () => turn(-1); next.onclick = () => turn(1);
  // Swiped by hand: read the page once the row stands still.
  track.addEventListener("scroll", () => { clearTimeout(still); still = setTimeout(() => { at = Math.min(pages - 1, Math.round(track.scrollLeft / step())); count(); }, 200); }, { passive: true });

  async function open() {
    const bar = innerWidth - document.documentElement.clientWidth;
    codeNote.textContent = payNote.textContent = "";
    if (!percent) part(".bag-code input").value = "";
    panel.showModal(); align(); panel.scrollTop = part(".bag-list").scrollTop = 0; panel.focus();
    document.documentElement.style.overflow = "hidden"; document.body.style.paddingRight = bar + "px"; // the page behind stays still
    try { await products(); fill(); suggest(); }
    catch { part(".bag-buy").hidden = part(".bag-like").hidden = true; part(".bag-empty").hidden = false; part(".bag-empty").textContent = "Your bag could not load. Please close it and try again."; return; }
    part(".bag-like").hidden = false;
  }
  const shut = () => { panel.classList.remove("out"); panel.close(); document.documentElement.style.overflow = document.body.style.paddingRight = ""; };
  // Slides out to the right. After a finger swipe it goes on from where the finger let go.
  async function close(from = 0) {
    if (panel.classList.contains("out")) return;
    panel.classList.add("out");
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const slide = panel.animate([{ transform: `translateX(${from}px)` }, { transform: "translateX(100%)" }], { duration: calm ? 0 : Math.max(200, 450 * (1 - from / panel.offsetWidth)), easing: from ? "ease-out" : "cubic-bezier(.5, 0, .3, 1)", fill: "forwards" });
    await slide.finished.catch(() => {});
    if (panel.open) shut();
    slide.cancel(); panel.style.transform = "";
  }
  // Phones and tablets: swipe the panel to the right to close it.
  let grip = null;
  panel.addEventListener("pointerdown", event => { grip = event.pointerType !== "mouse" && event.isPrimary && !event.target.closest(".bag-track, input") ? { x: event.clientX, y: event.clientY, time: event.timeStamp, dx: 0 } : null; });
  panel.addEventListener("pointermove", event => {
    if (!grip || !event.isPrimary) return;
    const dx = event.clientX - grip.x;
    if (!grip.on) { if (Math.abs(dx) < 10) return; if (dx < 0 || Math.abs(event.clientY - grip.y) > dx) { grip = null; return; } grip.on = true; }
    grip.dx = Math.max(0, dx); panel.style.transform = `translateX(${grip.dx}px)`;
  });
  const drop = event => {
    const g = grip; grip = null;
    if (!g?.on) return;
    if (event.type === "pointerup" && (g.dx > panel.offsetWidth * .3 || g.dx / (event.timeStamp - g.time) > .5)) return close(g.dx);
    panel.style.transform = "";
    panel.animate([{ transform: `translateX(${g.dx}px)` }, { transform: "none" }], { duration: 250, easing: "ease-out" });
  };
  panel.addEventListener("pointerup", drop); panel.addEventListener("pointercancel", drop);
  part(".bag-close").onclick = () => close();
  panel.addEventListener("cancel", event => { event.preventDefault(); close(); }); // Esc
  panel.addEventListener("click", event => { if (event.target === panel && event.clientX < panel.getBoundingClientRect().left) close(); });
  part(".bag-code").addEventListener("submit", event => {
    event.preventDefault();
    const code = event.target.elements[0].value.trim().toUpperCase();
    if (!code) return event.target.elements[0].focus();
    percent = Object.hasOwn(CODES, code) ? CODES[code] : 0;
    codeNote.textContent = percent ? `${percent}% off applied.` : "This code is not valid.";
    fill();
    codeNote.scrollIntoView({ block: "nearest" }); // not behind the order summary
  });
  part(".bag-pay").onclick = () => { payNote.textContent = "Checkout is not open yet."; };

  const button = document.getElementById("bag");
  button.setAttribute("aria-haspopup", "dialog");
  button.addEventListener("click", open);
  button.addEventListener("pointerenter", () => products().catch(() => {}), { once: true });
  readBag(); showBag();
  addEventListener("pageshow", event => { if (event.persisted) { if (panel.open) shut(); readBag(); showBag(); } }); // back with the Back button
}
