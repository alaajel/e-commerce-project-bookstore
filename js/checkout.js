pages.checkout = () => {
  if (!session) return location.href = "login.html?next=checkout.html";
  const c = getCart();
  if (!c.length) return note("#msg", "Your cart is empty.", 1);
  $("#sum").innerHTML = c.map(i => `<p>${esc(i.name)} × ${i.qty} — ${money(i.price * i.qty)}</p>`).join("") +
    (() => { const sub = c.reduce((s, i) => s + i.price * i.qty, 0); return `<p>Subtotal: ${money(sub)}<br>VAT (5%): ${money(sub * VAT)}</p><b>Total: ${money(sub * (1 + VAT))}</b>`; })();
  $("#f").onsubmit = async e => {
    e.preventDefault();
    const addr = $("#addr").value.trim();
    if (addr.length < 8) return note("#msg", "Please enter a full delivery address.", 1);
    const { data, error } = await db.rpc("place_order", { items: c.map(i => ({ id: i.id, qty: i.qty })), address: addr, method: $("#pay").value });
    if (error) return note("#msg", error.message, 1);
    saveCart([]); location.href = "orders.html?placed=" + data;
  };
};
