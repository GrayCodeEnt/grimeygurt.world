/* ============================================================
   STORE CONFIG — fill in checkout URLs to go live.
   Prices approved by Kris, Dec 12, 2026: hoodie $50, tees $30.
   Shipping is paid by the customer and added at checkout
   (Kris, Dec 12) — set each product's shipping rate below as a
   Stripe shipping rate on its payment link so it appears as a
   separate line item the customer pays. US standard, first
   item: hoodie $8.79, tee $4.95 (additional items less).
   Real cart: buyers can mix products and sizes in one
   checkout with ONE combined customer-paid shipping charge
   (highest first-item rate + Printful additional-item rate
   per extra piece: hoodie +$2.50, tee +$2.20 — verified on
   Printful's own shipping page, Dec 12, 2026).
   CART_CHECKOUT_ENDPOINT is the Make.com webhook URL that
   creates a Stripe Checkout Session (same pattern as the
   graycodeenterprise.net site cart, Make scenario 7032049;
   build spec in make-cart/).
   Until it is filled, single-product carts fall back to
   that product's Stripe Payment Link (paymentLink below,
   one per product — size is picked on the Stripe page).
   ============================================================ */
const CART_CHECKOUT_ENDPOINT = "https://hook.us2.make.com/o95rlj98rls5fhjd2osnblmbh7rkemg8"; // Make scenario 7417920 "Grimey Gurt RSOM cart checkout" (live Dec 12, 2026)
const STORE_CONFIG = {
  currency: "USD",
  products: [
    {
      id: "rsom-hoodie-black",
      name: "Roxbury State of Mind Hoodie — Black",
      desc: "Heavyweight fleece hoodie, white chest logo, black drawstrings. Red #ImGrimeyForever on the right wrist, R.S.O.M. label inside the neck.",
      image: "assets/store-hoodie.jpg",
      alt: "Black Roxbury State of Mind hoodie with white chest logo and black drawstrings",
      badge: "Signature",
      price: 50,
      shipping: 8.79, additionalShipping: 2.50, // customer-paid (US standard: first item / each additional)
      sizes: ["S", "M", "L", "XL", "2XL"],
      paymentLink: "" // <-- Stripe Payment Link for this product (interim/fallback checkout)
    },
    {
      id: "rsom-tee-black",
      name: "Roxbury State of Mind Tee — Black",
      desc: "Heavyweight black tee, white chest logo. Red #ImGrimeyForever on the right sleeve, R.S.O.M. label inside the neck.",
      image: "assets/store-black-tee.jpg",
      alt: "Black Roxbury State of Mind t-shirt with white chest logo",
      badge: "",
      price: 30,
      shipping: 4.95, additionalShipping: 2.20, // customer-paid (US standard: first item / each additional)
      sizes: ["S", "M", "L", "XL", "2XL"],
      paymentLink: "" // <-- Stripe Payment Link for this product (interim/fallback checkout)
    },
    {
      id: "rsom-tee-white",
      name: "Roxbury State of Mind Tee — White",
      desc: "Heavyweight white tee, black chest logo. Red #ImGrimeyForever on the right sleeve, R.S.O.M. label inside the neck.",
      image: "assets/store-white-tee.jpg",
      alt: "White Roxbury State of Mind t-shirt with black chest logo",
      badge: "",
      price: 30,
      shipping: 4.95, additionalShipping: 2.20, // customer-paid (US standard: first item / each additional)
      sizes: ["S", "M", "L", "XL", "2XL"],
      paymentLink: "" // <-- Stripe Payment Link for this product (interim/fallback checkout)
    }
  ]
};

(function storeAndCart() {
  const money = n => "$" + n.toFixed(2).replace(/\.00$/, "");
  const money2 = n => "$" + n.toFixed(2);
  const byId = id => STORE_CONFIG.products.find(p => p.id === id);
  const CART_KEY = "grimeygurt-cart-v1";

  /* ----- cart state (localStorage) ----- */
  let cart = [];
  try { cart = JSON.parse(localStorage.getItem(CART_KEY) || "[]"); } catch (e) { cart = []; }
  cart = cart.filter(i => byId(i.id) && byId(i.id).sizes.includes(i.size) && i.qty > 0);
  const saveCart = () => { try { localStorage.setItem(CART_KEY, JSON.stringify(cart)); } catch (e) {} };

  /* Combined shipping, customer pays: highest first-item rate in the
     cart + the additional-item rate for every extra piece. */
  function shippingTotal() {
    const units = [];
    cart.forEach(i => { for (let n = 0; n < i.qty; n++) units.push(byId(i.id)); });
    if (!units.length) return 0;
    units.sort((a, b) => b.shipping - a.shipping);
    let total = units[0].shipping;
    units.slice(1).forEach(p => { total += p.additionalShipping; });
    return Math.round(total * 100) / 100;
  }
  const subtotal = () => cart.reduce((sum, i) => sum + byId(i.id).price * i.qty, 0);
  const itemCount = () => cart.reduce((sum, i) => sum + i.qty, 0);

  /* ----- drawer ----- */
  const drawer = document.getElementById("cartDrawer");
  const overlay = document.getElementById("cartOverlay");
  const itemsBox = document.getElementById("cartItems");
  const msg = document.getElementById("cartMsg");
  function openCart() { drawer.classList.add("open"); overlay.classList.add("open"); drawer.setAttribute("aria-hidden", "false"); }
  function closeCart() { drawer.classList.remove("open"); overlay.classList.remove("open"); drawer.setAttribute("aria-hidden", "true"); }
  document.getElementById("cartOpenBtn").addEventListener("click", openCart);
  document.getElementById("cartCloseBtn").addEventListener("click", closeCart);
  overlay.addEventListener("click", closeCart);
  document.addEventListener("keydown", e => { if (e.key === "Escape") closeCart(); });
  if (location.hash === "#cart") openCart();

  function renderCart() {
    document.getElementById("cartCount").textContent = itemCount();
    if (!cart.length) {
      itemsBox.innerHTML = '<p class="cart-empty">Your cart is empty.<br>Add a piece from the collection.</p>';
    } else {
      itemsBox.innerHTML = cart.map((i, idx) => {
        const p = byId(i.id);
        return `<div class="cart-line">
          <img src="${p.image}" alt="${p.alt}">
          <div>
            <h4>${p.name}</h4>
            <p class="meta">Size ${i.size} &bull; ${money2(p.price)} each</p>
            <div class="cart-line-controls">
              <span class="qty">
                <button type="button" data-cart-qty="-1" data-idx="${idx}" aria-label="Decrease quantity">&minus;</button>
                <output>${i.qty}</output>
                <button type="button" data-cart-qty="1" data-idx="${idx}" aria-label="Increase quantity">+</button>
              </span>
              <button type="button" class="cart-remove" data-cart-remove="${idx}">Remove</button>
              <span class="cart-line-total">${money2(p.price * i.qty)}</span>
            </div>
          </div>
        </div>`;
      }).join("");
      itemsBox.querySelectorAll("[data-cart-qty]").forEach(b =>
        b.addEventListener("click", () => {
          const i = cart[Number(b.dataset.idx)];
          i.qty = Math.min(10, Math.max(1, i.qty + Number(b.dataset.cartQty)));
          saveCart(); renderCart();
        }));
      itemsBox.querySelectorAll("[data-cart-remove]").forEach(b =>
        b.addEventListener("click", () => {
          cart.splice(Number(b.dataset.cartRemove), 1);
          saveCart(); renderCart();
        }));
    }
    const sub = subtotal(), ship = shippingTotal();
    document.getElementById("cartSubtotal").textContent = money2(sub);
    document.getElementById("cartShipping").textContent = money2(ship);
    document.getElementById("cartTotal").textContent = money2(sub + ship);
    document.getElementById("cartCheckoutBtn").disabled = !cart.length;
  }

  /* ----- checkout ----- */
  document.getElementById("cartCheckoutBtn").addEventListener("click", async () => {
    if (!cart.length) return;
    msg.textContent = "";
    if (CART_CHECKOUT_ENDPOINT) {
      const btn = document.getElementById("cartCheckoutBtn");
      btn.disabled = true; btn.textContent = "Opening checkout…";
      try {
        const res = await fetch(CART_CHECKOUT_ENDPOINT, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ items: cart.map(i => ({ id: i.id, size: i.size, qty: i.qty })) })
        });
        const data = await res.json();
        if (data && data.url) { window.location.href = data.url; return; }
        throw new Error("no url");
      } catch (e) {
        btn.disabled = false; btn.textContent = "Checkout";
        msg.textContent = "Checkout hit a snag — please try again in a moment.";
      }
      return;
    }
    /* Interim fallback until the Make cart webhook is live. */
    const distinct = [...new Set(cart.map(i => i.id))];
    if (distinct.length === 1) {
      const link = byId(distinct[0]).paymentLink;
      if (link) { window.location.href = link; return; }
      msg.textContent = "Checkout is opening soon — the drop is being finalized. Follow @iamgrimeygurt so you don't miss it.";
    } else {
      msg.textContent = "Multi-item checkout is opening soon. For now, please check out each piece on its own so shipping stays right.";
    }
  });

  /* Return from Stripe */
  const params = new URLSearchParams(location.search);
  if (params.get("checkout") === "success") {
    cart = []; saveCart();
    msg.textContent = "Order received — thank you. Your piece is being made to order.";
    openCart();
  } else if (params.get("checkout") === "cancelled") {
    msg.textContent = "Checkout cancelled — your cart is saved here whenever you're ready.";
    openCart();
  }

  /* ----- product cards (store page only) ----- */
  const box = document.getElementById("products");
  if (box) {
  box.innerHTML = STORE_CONFIG.products.map(p => `
    <article class="product" data-product="${p.id}">
      <div class="product-media">
        <img src="${p.image}" alt="${p.alt}">
        ${p.badge ? `<span class="badge">${p.badge}</span>` : ""}
      </div>
      <div class="product-body">
        <h3>${p.name}</h3>
        <p class="desc">${p.desc}</p>
        <div class="price-row"><span class="price">${money(p.price)}</span></div>
        <p class="ship-line">+ $${p.shipping.toFixed(2)} shipping, added at checkout</p>
        <div>
          <p class="opt-label" id="size-label-${p.id}">Size</p>
          <div class="sizes" role="group" aria-labelledby="size-label-${p.id}">
            ${p.sizes.map(s => `<button type="button" class="size-btn" data-size="${s}" aria-pressed="${s === "L" ? "true" : "false"}">${s}</button>`).join("")}
          </div>
        </div>
        <div class="qty-row">
          <span class="opt-label">Qty</span>
          <span class="qty">
            <button type="button" data-qty="-1" aria-label="Decrease quantity">&minus;</button>
            <output data-qty-out>1</output>
            <button type="button" data-qty="1" aria-label="Increase quantity">+</button>
          </span>
        </div>
        <button type="button" class="btn btn-red checkout-btn" data-add-to-cart>Add to Cart &mdash; ${money(p.price)}</button>
        <p class="store-msg" role="status"></p>
      </div>
    </article>`).join("");

  box.querySelectorAll(".product").forEach(card => {
    const product = byId(card.dataset.product);
    const cardMsg = card.querySelector(".store-msg");
    const addBtn = card.querySelector("[data-add-to-cart]");
    const qtyOut = card.querySelector("[data-qty-out]");
    let size = "L", qty = 1;
    function sync() {
      card.querySelectorAll(".size-btn").forEach(b =>
        b.setAttribute("aria-pressed", String(b.dataset.size === size)));
      qtyOut.textContent = qty;
      addBtn.innerHTML = `Add to Cart &mdash; ${money(product.price * qty)}`;
    }
    card.querySelectorAll(".size-btn").forEach(b =>
      b.addEventListener("click", () => { size = b.dataset.size; cardMsg.textContent = ""; sync(); }));
    card.querySelectorAll("[data-qty]").forEach(b =>
      b.addEventListener("click", () => {
        qty = Math.min(10, Math.max(1, qty + Number(b.dataset.qty)));
        cardMsg.textContent = ""; sync();
      }));
    addBtn.addEventListener("click", () => {
      const existing = cart.find(i => i.id === product.id && i.size === size);
      if (existing) existing.qty = Math.min(10, existing.qty + qty);
      else cart.push({ id: product.id, size, qty });
      saveCart(); renderCart(); openCart();
    });
    sync();
  });
  }

  renderCart();
})();

/* ---------- marquee ---------- */
(function () {
  const items = ["Roxbury State of Mind", "#ImGrimeyForever", "Grimey Gurt", "617", "His legacy lives on — forever"];
  const seq = items.map(t => `<span>${t}</span><span class="dot">●</span>`).join("");
  const track = document.getElementById("marqueeTrack");
  if (track) track.innerHTML = seq + seq;
})();

/* ---------- community wall (front-end only; needs a backend to share posts) ---------- */
(function () {
  const KEY = "grimeygurt-wall";
  const form = document.getElementById("wallForm");
  if (!form) return;
  const msg = document.getElementById("wallMsg");
  const box = document.getElementById("wallPosts");
  const esc = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || "[]"); } catch (e) { return []; } };

  function render() {
    const posts = load();
    if (!posts.length) {
      box.innerHTML = '<p class="wall-empty">No memories shared yet — be the first.</p>';
      return;
    }
    box.innerHTML = posts.map(p => {
      let media = "";
      if (p.media) {
        media = p.mediaType === "video"
          ? `<video src="${p.media}" controls playsinline></video>`
          : `<img src="${p.media}" alt="Photo shared on the community wall">`;
      }
      // NOTE: email is stored for sign-up only and is never rendered.
      return `<article class="wall-post">${media}<p>${esc(p.text)}</p><p class="meta"><b>${esc(p.name)}</b> • ${esc(p.date)}</p></article>`;
    }).join("");
  }

  form.addEventListener("submit", e => {
    e.preventDefault();
    const name = document.getElementById("wallName").value.trim() || "Anonymous";
    const email = document.getElementById("wallEmail").value.trim();
    const text = document.getElementById("wallText").value.trim();
    const file = document.getElementById("wallFile").files[0];
    if (!email || email.indexOf("@") < 1 || email.indexOf(".", email.indexOf("@")) < 0) {
      msg.textContent = "Put your email in to post — you have to sign up with your email first. It stays private.";
      return;
    }
    if (!text && !file) { msg.textContent = "Write something or add a photo or video first."; return; }
    if (file && file.size > 5 * 1024 * 1024) { msg.textContent = "That file is over 5MB — please pick a smaller one."; return; }
    const finish = (media, mediaType) => {
      const posts = load();
      posts.unshift({ name, email, text, media: media || "", mediaType: mediaType || "", date: new Date().toLocaleDateString() });
      try { localStorage.setItem(KEY, JSON.stringify(posts)); }
      catch (err) { msg.textContent = "That file is too big to save — try a smaller photo or video."; return; }
      form.reset();
      msg.textContent = "Posted. Thank you for sharing.";
      render();
    };
    if (file) {
      const r = new FileReader();
      r.onload = () => finish(r.result, file.type.indexOf("video") === 0 ? "video" : "image");
      r.readAsDataURL(file);
    } else { finish("", ""); }
  });

  render();
})();

document.getElementById("year").textContent = new Date().getFullYear();
