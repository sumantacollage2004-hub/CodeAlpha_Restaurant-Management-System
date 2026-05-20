// ============================================================
// HELPERS
// ============================================================
const statusColor = { available:"#22c55e", occupied:"#ef4444", reserved:"#f59e0b", cleaning:"#8b5cf6" };
const orderColor  = { pending:"#94a3b8", preparing:"#f59e0b", serving:"#3b82f6", completed:"#22c55e", cancelled:"#ef4444" };

function badge(text, color) {
  return `<span class="badge" style="background:${color}22;color:${color};border:1px solid ${color}44">${text}</span>`;
}

function showToast(msg, color="#22c55e") {
  const t = document.getElementById("toast");
  t.textContent = msg;
  t.style.borderLeftColor = color;
  t.style.borderLeftWidth = "3px";
  t.classList.add("show");
  setTimeout(() => t.classList.remove("show"), 2800);
}

let cart = [];

// ============================================================
// RENDER FUNCTIONS
// ============================================================

// ── DASHBOARD ──
function renderDashboard() {
  const active  = DB.orders.filter(o => o.status !== "completed" && o.status !== "cancelled");
  const revenue = DB.orders.reduce((s,o) => s+o.total, 0);
  const avail   = DB.tables.filter(t => t.status === "available").length;
  const low     = DB.getLowStockItems();

  let alertHtml = "";
  if (low.length) {
    const rows = low.map(i => `<div class="alert-row"><span>${i.item}</span><span>${i.quantity} ${i.unit} (min: ${i.minStock})</span></div>`).join("");
    alertHtml = `<div class="alert alert-red"><div class="alert-title">⚠ Low Stock Alerts</div>${rows}</div>`;
  }

  const orderRows = active.length
    ? active.map(o => {
        const tbl = DB.tables.find(t => t.id === o.tableId);
        const col = orderColor[o.status];
        const actions = o.status === "preparing"
          ? `<button class="btn btn-blue btn-sm" onclick="API.updateStatus(${o.id},'serving')">Mark Serving</button>`
          : o.status === "serving"
          ? `<button class="btn btn-green btn-sm" onclick="API.updateStatus(${o.id},'completed')">Complete</button>`
          : "";
        return `
          <div class="order-row">
            <div class="order-row-left">
              <span class="order-id">#${o.id}</span>
              <span class="order-meta">${tbl?.number} · ${o.time} · ${o.server}</span>
            </div>
            <div class="order-row-right">
              <span style="color:#d4a853;font-weight:700">$${o.total.toFixed(2)}</span>
              ${badge(o.status, col)}
              ${actions}
            </div>
          </div>`;
      }).join("")
    : `<div class="empty">No active orders</div>`;

  document.getElementById("content").innerHTML = `
    <div class="stat-grid">
      <div class="stat-card"><div class="stat-label">Today's Revenue</div><div class="stat-value" style="color:#22c55e">$${revenue.toFixed(0)}</div><div class="stat-sub">${DB.orders.length} orders</div></div>
      <div class="stat-card"><div class="stat-label">Active Orders</div><div class="stat-value" style="color:#f59e0b">${active.length}</div><div class="stat-sub">In progress</div></div>
      <div class="stat-card"><div class="stat-label">Available Tables</div><div class="stat-value" style="color:#3b82f6">${avail}</div><div class="stat-sub">of ${DB.tables.length} total</div></div>
      <div class="stat-card"><div class="stat-label">Stock Alerts</div><div class="stat-value" style="color:${low.length?"#ef4444":"#22c55e"}">${low.length}</div><div class="stat-sub">Low inventory</div></div>
    </div>
    ${alertHtml}
    <div class="card"><div class="card-title">Active Orders</div>${orderRows}</div>`;
}

// ── TABLES ──
function renderTables() {
  const legend = Object.entries(statusColor).map(([s,c]) =>
    `<div class="legend-item"><div class="legend-dot" style="background:${c}"></div>${s}</div>`).join("");

  const cards = DB.tables.map(t => {
    const col = statusColor[t.status];
    let btn = "";
    if (t.status === "cleaning")  btn = `<button class="btn btn-green btn-sm btn-full mt-16" onclick="API.tableStatus(${t.id},'available')">Mark Clean ✓</button>`;
    if (t.status === "occupied")  btn = `<button class="btn btn-ghost btn-sm btn-full mt-16" onclick="API.tableStatus(${t.id},'cleaning')">Clear Table</button>`;
    return `
      <div class="table-card" style="border-color:${col}55">
        <div class="table-num" style="color:${col}">${t.number}</div>
        <div class="table-info">${t.section} · ${t.capacity} seats</div>
        ${badge(t.status, col)}
        ${btn}
      </div>`;
  }).join("");

  document.getElementById("content").innerHTML = `
    <div class="legend">${legend}</div>
    <div class="table-grid">${cards}</div>`;
}

// ── ORDERS ──
function renderOrders() {
  const categories = [...new Set(DB.menuItems.map(m => m.category))];
  const menuHtml = categories.map(cat => {
    const items = DB.menuItems.filter(m => m.category === cat && m.available).map(item => `
      <div class="menu-item-card" onclick="addToCart(${item.id})">
        <div class="menu-item-name">${item.name}</div>
        <div class="menu-item-desc">${item.description}</div>
        <div class="menu-item-footer">
          <span class="menu-item-price">$${item.price.toFixed(2)}</span>
          <span class="menu-item-stock">Stock: ${item.stock}</span>
        </div>
      </div>`).join("");
    return `<div class="menu-section-title">${cat}</div><div class="menu-items-grid">${items}</div>`;
  }).join("");

  const availTables = DB.tables.filter(t => t.status === "available" || t.status === "occupied");
  const tableOpts = availTables.map(t => `<option value="${t.id}">${t.number} – ${t.section} (${t.capacity} seats)</option>`).join("");

  document.getElementById("content").innerHTML = `
    <div class="orders-layout">
      <div>${menuHtml}</div>
      <div class="cart-sticky">
        <div class="card">
          <div class="card-title">Order Cart</div>
          <div class="field"><label>Table</label>
            <select id="cart-table"><option value="">Select table…</option>${tableOpts}</select>
          </div>
          <div class="field"><label>Server</label>
            <input id="cart-server" type="text" placeholder="Server name"/>
          </div>
          <div id="cart-items"><div class="empty">No items added</div></div>
          <div id="cart-total"></div>
          <div id="cart-btn" class="mt-16"></div>
        </div>
      </div>
    </div>`;
  renderCart();
}

function renderCart() {
  const el = document.getElementById("cart-items");
  const totalEl = document.getElementById("cart-total");
  const btnEl  = document.getElementById("cart-btn");
  if (!el) return;

  if (!cart.length) {
    el.innerHTML = `<div class="empty">No items added</div>`;
    totalEl.innerHTML = "";
    btnEl.innerHTML = "";
    return;
  }
  el.innerHTML = cart.map(c => `
    <div class="cart-item">
      <div>
        <div class="cart-item-name">${c.name}</div>
        <div class="cart-item-sub">x${c.qty} · $${(c.price*c.qty).toFixed(2)}</div>
      </div>
      <button class="remove-btn" onclick="removeFromCart(${c.menuItemId})">×</button>
    </div>`).join("");

  const total = cart.reduce((s,c) => s + c.price*c.qty, 0);
  totalEl.innerHTML = `<div class="cart-total"><span>Total</span><span>$${total.toFixed(2)}</span></div>`;
  btnEl.innerHTML   = `<button class="btn btn-gold btn-full" onclick="API.placeOrder()">Place Order</button>`;
}

function addToCart(id) {
  const item = DB.menuItems.find(m => m.id === id);
  if (!item) return;
  const ex = cart.find(c => c.menuItemId === id);
  if (ex) ex.qty++;
  else cart.push({ menuItemId:id, name:item.name, price:item.price, qty:1 });
  renderCart();
}

function removeFromCart(id) {
  cart = cart.filter(c => c.menuItemId !== id);
  renderCart();
}

// ── RESERVATIONS ──
function renderReservations() {
  const availTables = DB.tables.filter(t => t.status === "available");
  const tableOpts = availTables.map(t => `<option value="${t.id}">${t.number} – ${t.section} (${t.capacity} seats)</option>`).join("");

  const resList = DB.reservations.map(r => {
    const tbl = DB.tables.find(t => t.id === r.tableId);
    const col = r.status === "confirmed" ? "#22c55e" : "#ef4444";
    return `
      <div class="card" style="margin-bottom:12px">
        <div style="display:flex;justify-content:space-between;align-items:flex-start">
          <div>
            <div style="font-weight:700;font-size:15px">${r.name}</div>
            <div style="color:var(--muted);font-size:13px">${r.date} at ${r.time} · ${r.guests} guests</div>
            <div style="color:var(--dim);font-size:12px">${tbl?.number} – ${tbl?.section} · ${r.phone}</div>
          </div>
          ${badge(r.status, col)}
        </div>
      </div>`;
  }).join("") || `<div class="empty">No reservations</div>`;

  document.getElementById("content").innerHTML = `
    <div class="res-layout">
      <div>
        <h3 style="color:var(--gold);margin-bottom:16px;font-family:'Playfair Display',serif">Current Reservations</h3>
        ${resList}
      </div>
      <div class="card">
        <div class="card-title">New Reservation</div>
        <div class="field"><label>Guest Name</label><input id="res-name" type="text" placeholder="Full name"/></div>
        <div class="field"><label>Phone</label><input id="res-phone" type="text" placeholder="555-0000"/></div>
        <div class="grid-2">
          <div class="field"><label>Date</label><input id="res-date" type="date" value="2026-05-16"/></div>
          <div class="field"><label>Time</label><input id="res-time" type="time" value="19:00"/></div>
        </div>
        <div class="field"><label>Guests</label><input id="res-guests" type="number" min="1" max="20" placeholder="2"/></div>
        <div class="field"><label>Table</label>
          <select id="res-table"><option value="">Select available table…</option>${tableOpts}</select>
        </div>
        <button class="btn btn-gold btn-full" onclick="API.addReservation()">Confirm Reservation</button>
      </div>
    </div>`;
}

// ── INVENTORY ──
function renderInventory() {
  const rows = DB.inventory.map(i => {
    const low = i.quantity <= i.minStock;
    return `
      <tr class="${low?"low-stock-row":""}">
        <td style="font-weight:600">${i.item}</td>
        <td style="color:var(--muted)">${i.supplier}</td>
        <td style="font-weight:700;color:${low?"#ef4444":"var(--text)"}">${i.quantity} ${i.unit}</td>
        <td style="color:var(--dim)">${i.minStock} ${i.unit}</td>
        <td style="color:#d4a853">$${i.cost.toFixed(2)}</td>
        <td>${low ? badge("Low Stock","#ef4444") : badge("OK","#22c55e")}</td>
        <td><button class="btn btn-blue btn-sm" onclick="API.restock(${i.id})">Restock +10</button></td>
      </tr>`;
  }).join("");

  document.getElementById("content").innerHTML = `
    <div class="card" style="overflow-x:auto">
      <table class="data-table">
        <thead><tr><th>Item</th><th>Supplier</th><th>Quantity</th><th>Min Stock</th><th>Cost/Unit</th><th>Status</th><th>Action</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>`;
}

// ── MENU ADMIN ──
function renderMenu() {
  const rows = DB.menuItems.map(m => `
    <tr style="opacity:${m.available?1:.45}">
      <td style="font-weight:600">${m.name}</td>
      <td style="color:var(--muted)">${m.category}</td>
      <td style="color:#d4a853">$${m.price}</td>
      <td style="color:var(--dim)">$${m.cost}</td>
      <td style="color:${m.stock<10?"#ef4444":"var(--text)"}">${m.stock}</td>
      <td>${badge(m.available?"Active":"Hidden", m.available?"#22c55e":"#64748b")}</td>
      <td><button class="btn btn-sm ${m.available?"btn-red":"btn-green"}" onclick="API.toggleMenu(${m.id})">${m.available?"Hide":"Show"}</button></td>
    </tr>`).join("");

  document.getElementById("content").innerHTML = `
    <div style="display:grid;grid-template-columns:1fr 300px;gap:20px">
      <div class="card" style="overflow-x:auto">
        <div class="card-title">All Menu Items</div>
        <table class="data-table">
          <thead><tr><th>Name</th><th>Category</th><th>Price</th><th>Cost</th><th>Stock</th><th>Status</th><th>Toggle</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
      <div class="card">
        <div class="card-title">Add Menu Item</div>
        <div class="field"><label>Name</label><input id="mn-name" type="text"/></div>
        <div class="grid-2">
          <div class="field"><label>Price ($)</label><input id="mn-price" type="number" step="0.01"/></div>
          <div class="field"><label>Cost ($)</label><input id="mn-cost" type="number" step="0.01"/></div>
        </div>
        <div class="field"><label>Stock</label><input id="mn-stock" type="number"/></div>
        <div class="field"><label>Category</label>
          <select id="mn-cat">
            <option>Starter</option><option>Main</option><option>Dessert</option><option>Beverage</option>
          </select>
        </div>
        <div class="field"><label>Description</label><input id="mn-desc" type="text"/></div>
        <button class="btn btn-gold btn-full" onclick="API.addMenuItem()">Add to Menu</button>
      </div>
    </div>`;
}

// ── REPORTS ──
function renderReports() {
  const orders = DB.orders;
  const revenue = orders.reduce((s,o) => s+o.total, 0);
  const avg = orders.length ? revenue/orders.length : 0;
  const low = DB.getLowStockItems();

  const statusBars = ["preparing","serving","completed","cancelled"].map(s => {
    const c = orders.filter(o => o.status===s).length;
    const pct = orders.length ? (c/orders.length)*100 : 0;
    return `<div class="bar-row">
      <div class="bar-label"><span style="color:var(--muted);text-transform:capitalize">${s}</span><span style="color:var(--text);font-weight:600">${c}</span></div>
      <div class="bar-track"><div class="bar-fill" style="width:${pct}%;background:${orderColor[s]||"#94a3b8"}"></div></div>
    </div>`;
  }).join("");

  const stockRows = low.map(i => `
    <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 0;border-bottom:1px solid var(--border)">
      <div>
        <div style="font-size:13px;font-weight:600">${i.item}</div>
        <div style="color:var(--dim);font-size:11px">${i.supplier}</div>
      </div>
      <div style="text-align:right">
        <div style="color:#ef4444;font-weight:700">${i.quantity} ${i.unit}</div>
        <div style="color:var(--dim);font-size:11px">min: ${i.minStock}</div>
      </div>
    </div>`).join("") || `<div class="empty">All items stocked</div>`;

  document.getElementById("content").innerHTML = `
    <div class="stat-grid" style="margin-bottom:24px">
      <div class="stat-card"><div class="stat-label">Total Revenue</div><div class="stat-value" style="color:#22c55e">$${revenue.toFixed(0)}</div><div class="stat-sub">All orders</div></div>
      <div class="stat-card"><div class="stat-label">Total Orders</div><div class="stat-value" style="color:#3b82f6">${orders.length}</div></div>
      <div class="stat-card"><div class="stat-label">Avg Order Value</div><div class="stat-value" style="color:#f59e0b">$${avg.toFixed(2)}</div></div>
      <div class="stat-card"><div class="stat-label">Tables</div><div class="stat-value" style="color:#8b5cf6">${DB.tables.length}</div><div class="stat-sub">${DB.tables.filter(t=>t.status==="available").length} available</div></div>
    </div>
    <div class="reports-grid">
      <div class="card"><div class="card-title">Orders by Status</div>${statusBars}</div>
      <div class="card"><div class="card-title">⚠ Low Stock Items</div>${stockRows}</div>
    </div>`;
}

// ============================================================
// API  (simulates Express/Django REST endpoints)
// ============================================================
const API = {
  updateStatus(id, status) {
    DB.updateOrderStatus(id, status);
    showToast(`Order #${id} → ${status}`);
    renderDashboard();
  },
  tableStatus(id, status) {
    DB.updateTableStatus(id, status);
    showToast(`Table updated to ${status}`);
    renderTables();
  },
  placeOrder() {
    const tableId = +document.getElementById("cart-table").value;
    const server  = document.getElementById("cart-server").value.trim();
    if (!tableId)  { showToast("Select a table first", "#ef4444"); return; }
    if (!cart.length) { showToast("Cart is empty", "#ef4444"); return; }
    const enriched = cart.map(c => ({ ...c }));
    DB.placeOrder(tableId, enriched, server || "Staff");
    cart = [];
    showToast("Order placed successfully!");
    renderOrders();
  },
  addReservation() {
    const name    = document.getElementById("res-name").value.trim();
    const phone   = document.getElementById("res-phone").value.trim();
    const date    = document.getElementById("res-date").value;
    const time    = document.getElementById("res-time").value;
    const guests  = +document.getElementById("res-guests").value;
    const tableId = +document.getElementById("res-table").value;
    if (!name || !tableId) { showToast("Fill required fields", "#ef4444"); return; }
    DB.addReservation({ name, phone, date, time, guests, tableId });
    showToast(`Reservation confirmed for ${name}`);
    renderReservations();
  },
  restock(id) {
    DB.restockInventory(id, 10);
    showToast("Inventory restocked (+10)");
    renderInventory();
  },
  toggleMenu(id) {
    const m = DB.toggleMenuItem(id);
    showToast(`${m.name} ${m.available ? "shown" : "hidden"}`);
    renderMenu();
  },
  addMenuItem() {
    const name  = document.getElementById("mn-name").value.trim();
    const price = +document.getElementById("mn-price").value;
    if (!name || !price) { showToast("Name and price required", "#ef4444"); return; }
    DB.addMenuItem({
      name, price,
      cost:  +document.getElementById("mn-cost").value,
      stock: +document.getElementById("mn-stock").value,
      category: document.getElementById("mn-cat").value,
      description: document.getElementById("mn-desc").value,
    });
    showToast(`${name} added to menu`);
    renderMenu();
  },
};

// ============================================================
// ROUTER
// ============================================================
const renderers = {
  dashboard: renderDashboard,
  tables:    renderTables,
  orders:    renderOrders,
  reservations: renderReservations,
  inventory: renderInventory,
  menu:      renderMenu,
  reports:   renderReports,
};
const titles = { dashboard:"Dashboard", tables:"Tables", orders:"Orders", reservations:"Reservations", inventory:"Inventory", menu:"Menu Admin", reports:"Reports" };

document.querySelectorAll(".nav-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".nav-btn").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    const tab = btn.dataset.tab;
    document.getElementById("page-title").textContent = titles[tab];
    renderers[tab]?.();
  });
});

// Date in topbar
document.getElementById("topbar-date").textContent =
  new Date().toLocaleDateString("en-US", { weekday:"long", year:"numeric", month:"long", day:"numeric" });

// Init
renderDashboard();