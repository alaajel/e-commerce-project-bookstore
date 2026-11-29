const getCart = () => { try { return JSON.parse(localStorage.getItem("cart")) || []; } catch { return []; } };
const saveCart = c => localStorage.setItem("cart", JSON.stringify(c));
const cartCount = () => getCart().reduce((n, i) => n + i.qty, 0);

function addToCart(p) {
  const c = getCart(), i = c.find(x => x.id === p.product_id);
  if (i) { if (i.qty < p.stock) i.qty++; }
  else c.push({ id: p.product_id, name: p.name, price: p.price, qty: 1, stock: p.stock });
  saveCart(c); renderNav();
}

pages.cart = () => {
  const draw = () => {
    const c = getCart();
    if (!c.length) { $("#cart").innerHTML = "<p>Your cart is empty. <a href='products.html'>Browse products</a></p>"; return; }
    const total = c.reduce((s, i) => s + i.price * i.qty, 0);
    $("#cart").innerHTML = `<table><tr><th>Item</th><th>Price</th><th>Qty</th><th></th></tr>` +
      c.map((i, n) => `<tr><td>${esc(i.name)}</td><td>${money(i.price)}</td>
      <td><input type="number" min="1" max="${i.stock}" value="${i.qty}" data-n="${n}" style="width:70px"></td>
      <td><button class="alt" data-rm="${n}">Remove</button></td></tr>`).join("") +
      `</table><p>Subtotal: ${money(total)}<br>VAT (5%): ${money(total * VAT)}</p><h3>Total: ${money(total * (1 + VAT))}</h3><a class="btn" href="checkout.html">Go to checkout</a>`;
    document.querySelectorAll("[data-n]").forEach(e => e.onchange = () => {
      const c = getCart(), i = c[e.dataset.n];
      i.qty = Math.max(1, Math.min(+e.value || 1, i.stock)); saveCart(c); draw(); renderNav();
    });
    document.querySelectorAll("[data-rm]").forEach(b => b.onclick = () => {
      const c = getCart(); c.splice(b.dataset.rm, 1); saveCart(c); draw(); renderNav();
    });
  };
  draw();
};
