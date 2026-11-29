const SUPABASE_URL = "https://wxrjgdptozmuxicluzrg.supabase.co";
const SUPABASE_KEY = "sb_publishable_3Vl12ki1p4VctVi7jCk2eg_fZ-WlbB_";
const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

const $ = s => document.querySelector(s);
const money = n => "AED " + Number(n).toFixed(2);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const param = k => new URLSearchParams(location.search).get(k);
const note = (el, t, bad) => $(el).innerHTML = `<div class="msg ${bad ? "err" : ""}">${esc(t)}</div>`;
const VAT = 0.05;
const PAY = { cash_on_delivery: "Cash on delivery", card_on_delivery: "Card on delivery" };
const pages = {};
let session = null;

async function renderNav() {
  const { data } = await db.auth.getSession();
  session = data.session;
  const L = (h, t) => `<a href="${h}"${location.pathname.endsWith(h) ? ' aria-current="page"' : ""}>${t}</a>`;
  $("#nav").innerHTML = `<a href="index.html">Campus Bookstore</a><nav>${L("products.html", "Products")}${L("dashboard.html", "Analytics")}${L("about.html", "About")}</nav><div class="acct">` +
    (session ? L("orders.html", "My orders") + `<a href="#" id="out">Log out</a>` : L("login.html", "Log in") + L("register.html", "Register")) +
    `<a class="cart" href="cart.html">Cart <span>${cartCount()}</span></a></div>`;
  $("#out")?.addEventListener("click", async e => { e.preventDefault(); await db.auth.signOut(); location.href = "index.html"; });
}

const stockLabel = s => s < 1 ? ["out", "Sold out"] : s <= 5 ? ["low", "Only " + s + " left"] : ["ok", "In stock"];
const card = p => {
  const [k, t] = stockLabel(p.stock); return `<a class="book c${p.category_id % 6}" href="product-detail.html?id=${p.product_id}">
  <span class="cover">${p.image_url ? `<img src="${esc(p.image_url)}" alt="">` : `<b>${esc(p.name)}</b>`}<i>${esc(p.category?.name)}</i></span>
  <span class="meta"><strong>${money(p.price)}</strong><em class="${k}">${t}</em></span></a>`;
};

async function loadCats(sel) {
  const { data } = await db.from("category").select("*").order("name");
  sel.innerHTML += (data || []).map(c => `<option value="${c.category_id}">${esc(c.name)}</option>`).join("");
}

pages.home = async () => {
  const [{ data: cats }, { data }] = await Promise.all([
    db.from("category").select("*").order("name"),
    db.from("product").select("*, category(name)").order("product_id", { ascending: false }).limit(4)
  ]);
  $("#cats").innerHTML = (cats || []).map(c => `<a class="spine c${c.category_id % 6}" href="products.html?cat=${c.category_id}">${esc(c.name)}</a>`).join("");
  $("#list").innerHTML = (data || []).map(card).join("");
};

pages.products = async () => {
  await loadCats($("#cat"));
  if (param("cat")) $("#cat").value = param("cat");
  const run = async () => {
    let q = db.from("product").select("*, category(name)");
    $("#q").value.toLowerCase().split(/\s+/).map(w => w.replace(/[,()%*]/g, "")).filter(Boolean)
      .forEach(w => q = q.or(`name.ilike.%${w}%,description.ilike.%${w}%`));
    if ($("#cat").value) q = q.eq("category_id", $("#cat").value);
    if ($("#min").value) q = q.gte("price", $("#min").value);
    if ($("#max").value) q = q.lte("price", $("#max").value);
    if ($("#avail").checked) q = q.gt("stock", 0);
    const [col, dir] = $("#sort").value.split("-");
    const { data, error } = await q.order(col, { ascending: dir === "asc" });
    if (error) return note("#list", error.message, 1);
    $("#list").innerHTML = data.length ? data.map(card).join("") : "<p>No products match.</p>";
  };
  document.querySelectorAll(".bar > *").forEach(e => e.oninput = run);
  run();
};

pages.detail = async () => {
  const { data: p, error } = await db.from("product").select("*, category(name)").eq("product_id", param("id")).single();
  if (error) return note("#item", "Product not found.", 1);
  const [k, t] = stockLabel(p.stock);
  $("#item").innerHTML = `<div class="detail c${p.category_id % 6}"><div class="cover">${p.image_url ? `<img src="${esc(p.image_url)}" alt="">` : `<b>${esc(p.name)}</b>`}<i>${esc(p.category?.name)}</i></div>
    <div><p class="note">${esc(p.category?.name)}</p><h1>${esc(p.name)}</h1><p>${esc(p.description)}</p>
    <div class="price">${money(p.price)}</div><p class="note">Excludes 5% VAT, added at checkout.</p><p>${t}</p>
    <button id="add" ${p.stock < 1 ? "disabled" : ""}>Add to cart</button></div></div>`;
  $("#add").onclick = () => { addToCart(p); note("#msg", "Added to cart."); };
};

pages.orders = async () => {
  if (!session) return location.href = "login.html?next=orders.html";
  if (param("placed")) note("#msg", "Order #" + param("placed") + " confirmed. Thank you!");
  const draw = async () => {
    const { data, error } = await db.from("orders").select("*, order_items(quantity,unit_price,product(name))").order("created_at", { ascending: false });
    if (error) return note("#list", error.message, 1);
    $("#list").innerHTML = data.length ? data.map(o => `<div class="card" style="margin-bottom:12px">
      <b>Order #${o.order_id}</b> · ${new Date(o.created_at).toLocaleString()} · ${esc(o.status)} · ${PAY[o.payment_method] || ""}<br>Subtotal ${money(o.total - o.vat)} + VAT ${money(o.vat)} = <b>${money(o.total)}</b>
      <ul>${o.order_items.map(i => `<li>${esc(i.product?.name)} × ${i.quantity} @ ${money(i.unit_price)}</li>`).join("")}</ul>
      ${o.status === "pending" ? `<button class="alt" data-c="${o.order_id}">Cancel order</button>` : ""}
      ${o.status === "cancelled" ? `<button class="alt" data-d="${o.order_id}">Delete</button>` : ""}</div>`).join("") : "<p>No orders yet.</p>";
    document.querySelectorAll("[data-c]").forEach(b => b.onclick = async () => { await db.from("orders").update({ status: "cancelled" }).eq("order_id", b.dataset.c); draw(); });
    document.querySelectorAll("[data-d]").forEach(b => b.onclick = async () => { await db.from("orders").delete().eq("order_id", b.dataset.d); draw(); });
  };
  draw();
};

pages.dash = async () => {
  await loadCats($("#cat"));
  Chart.defaults.color = getComputedStyle(document.body).color;
  const colors = ["#1F5FA8", "#1B6F6A", "#6B2D5C", "#2E6B3A", "#B4233C", "#475569", "#FFC233"], charts = {};
  let rep = null;
  const draw = (id, type, rows, key, val, label) => {
    charts[id]?.destroy();
    const pie = type === "pie";
    charts[id] = new Chart($(id), {
      type, data: { labels: rows.map(r => r[key]), datasets: [{ label, data: rows.map(r => r[val]), backgroundColor: pie ? colors : colors[0], borderColor: pie ? "transparent" : colors[0] }] },
      options: { indexAxis: id === "#top" ? "y" : "x", plugins: { legend: { display: pie } } }
    });
  };
  const run = async () => {
    const [{ data: r, error }, { data: s }] = await Promise.all([db.rpc("store_report", { cat: $("#cat").value || null }), db.rpc("store_stats")]);
    if (error) return note("#stats", error.message, 1);
    rep = r;
    $("#stats").innerHTML = [["Total revenue (incl. VAT)", money(r.revenue)], ["Orders", r.orders], ["Customers", r.customers], ["Average order value", money(r.avg_order)], ["Products", s?.products ?? "-"]]
      .map(([k, v]) => `<div class="card">${k}<b>${v}</b></div>`).join("");
    draw("#top", "bar", r.top, "name", "units", "Units sold");
    draw("#monthly", "line", r.monthly, "month", "revenue", "Revenue (AED)");
    draw("#bycat", "pie", r.by_category, "name", "revenue", "Revenue (AED)");
    draw("#status", "pie", r.status, "name", "total", "Orders");
    $("#low").innerHTML = (s?.low_stock || []).map(p => `<li>${esc(p.name)} - ${p.stock} left</li>`).join("") || "<li>None</li>";
  };
  $("#cat").onchange = run;
  $("#xls").onclick = () => {
    if (!rep) return;
    const wb = XLSX.utils.book_new();
    const add = (name, rows) => XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), name);
    add("Dashboard", [["Total revenue (incl. VAT)", rep.revenue], ["Number of orders", rep.orders], ["Number of customers", rep.customers], ["Average order value", rep.avg_order]].map(([Metric, Value]) => ({ Metric, Value })));
    add("TopProducts", rep.top.map(x => ({ Product: x.name, "Units sold": x.units })));
    add("RevenueByCategory", rep.by_category.map(x => ({ Category: x.name, "Revenue (AED)": x.revenue })));
    add("MonthlyRevenue", rep.monthly.map(x => ({ Month: x.month, "Revenue (AED)": x.revenue })));
    add("OrderStatus", rep.status.map(x => ({ Status: x.name, Orders: x.total })));
    XLSX.writeFile(wb, "bookstore-dashboard.xlsx");
  };
  run();
};

document.addEventListener("DOMContentLoaded", async () => { await renderNav(); pages[document.body.dataset.page]?.(); });
