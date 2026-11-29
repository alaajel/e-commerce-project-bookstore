const SUPABASE_URL = "https://wxrjgdptozmuxicluzrg.supabase.co";
const SUPABASE_KEY = "sb_publishable_3Vl12ki1p4VctVi7jCk2eg_fZ-WlbB_";
const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

const $ = s => document.querySelector(s);
const money = n => "AED " + Number(n).toFixed(2);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const param = k => new URLSearchParams(location.search).get(k);
const note = (el, t, bad) => $(el).innerHTML = `<div class="msg ${bad ? "err" : ""}">${esc(t)}</div>`;
const VAT = 0.05;
const PAY = { cash_on_delivery: "Cash on delivery", card_on_delivery: "Card on delivery" };
const pages = {};
let session = null;

async function renderNav() {
  const { data } = await db.auth.getSession();
  session = data.session;
  $("#nav").innerHTML = `<a href="index.html"><b>📚 Campus Bookstore</b></a><nav>
    <a href="products.html">Products</a><a href="dashboard.html">Analytics</a><a href="about.html">About</a>
    <a href="cart.html">Cart (${cartCount()})</a>` +
    (session ? `<a href="orders.html">My orders</a><a href="#" id="out">Logout</a>`
             : `<a href="login.html">Login</a><a href="register.html">Register</a>`) + `</nav>`;
  $("#out")?.addEventListener("click", async e => { e.preventDefault(); await db.auth.signOut(); location.href = "index.html"; });
}

const card = p => `<div class="card"><div class="img">${p.image_url ? `<img src="${esc(p.image_url)}" alt="">` : "📘"}</div>
  <a href="product-detail.html?id=${p.product_id}"><b>${esc(p.name)}</b></a><div>${esc(p.category?.name)}</div>
  <div>${money(p.price)} · ${p.stock > 0 ? p.stock + " in stock" : "Out of stock"}</div></div>`;

async function loadCats(sel) {
  const { data } = await db.from("category").select("*").order("name");
  sel.innerHTML += (data || []).map(c => `<option value="${c.category_id}">${esc(c.name)}</option>`).join("");
}

pages.home = async () => {
  const { data } = await db.from("product").select("*, category(name)").order("product_id", { ascending: false }).limit(4);
  $("#list").innerHTML = (data || []).map(card).join("");
};

pages.products = async () => {
  await loadCats($("#cat"));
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
  $("#item").innerHTML = `<div class="card"><h2>${esc(p.name)}</h2><p>${esc(p.category?.name)}</p><p>${esc(p.description)}</p>
    <h3>${money(p.price)}</h3><p>${p.stock > 0 ? p.stock + " in stock" : "Out of stock"}</p>
    <button id="add" ${p.stock < 1 ? "disabled" : ""}>Add to cart</button></div>`;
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
  const { data: s, error } = await db.rpc("store_stats");
  if (error) return note("#stats", error.message, 1);
  $("#stats").innerHTML = [["Products", s.products], ["Orders", s.orders], ["Total sales (incl. VAT)", money(s.sales)]]
    .map(([k, v]) => `<div class="card">${k}<b>${v}</b></div>`).join("");
  const max = Math.max(1, ...s.popular.map(p => p.sold));
  $("#pop").innerHTML = s.popular.map(p => `<div>${esc(p.name)} (${p.sold})<div class="hbar" style="width:${p.sold / max * 100}%"></div></div>`).join("") || "<p>No sales yet.</p>";
  $("#low").innerHTML = s.low_stock.map(p => `<li>${esc(p.name)} — ${p.stock} left</li>`).join("") || "<li>None</li>";
};

document.addEventListener("DOMContentLoaded", async () => { await renderNav(); pages[document.body.dataset.page]?.(); });
