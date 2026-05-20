// ============================================================
// IN-MEMORY DATABASE  — models all backend tables
// ============================================================
const DB = {
  menuItems: [
    { id:1, name:"Grilled Salmon",     category:"Main",     price:24.99, cost:10.0, stock:40, description:"Atlantic salmon with herbs",        available:true },
    { id:2, name:"Caesar Salad",       category:"Starter",  price:12.99, cost:3.5,  stock:60, description:"Romaine, parmesan, croutons",        available:true },
    { id:3, name:"Beef Tenderloin",    category:"Main",     price:38.99, cost:18.0, stock:15, description:"Prime cut, medium rare",             available:true },
    { id:4, name:"Chocolate Lava Cake",category:"Dessert",  price:9.99,  cost:2.5,  stock:30, description:"Warm with vanilla ice cream",        available:true },
    { id:5, name:"Sparkling Water",    category:"Beverage", price:3.99,  cost:0.5,  stock:100,description:"San Pellegrino 500ml",              available:true },
    { id:6, name:"House Red Wine",     category:"Beverage", price:8.99,  cost:2.0,  stock:8,  description:"Cabernet Sauvignon glass",           available:true },
    { id:7, name:"Truffle Pasta",      category:"Main",     price:29.99, cost:12.0, stock:25, description:"Black truffle, pappardelle",         available:true },
    { id:8, name:"Bruschetta",         category:"Starter",  price:8.99,  cost:2.0,  stock:50, description:"Tomato, basil, garlic crostini",     available:true },
  ],
  tables: [
    { id:1, number:"T1", capacity:2, status:"available", section:"Window" },
    { id:2, number:"T2", capacity:4, status:"occupied",  section:"Window" },
    { id:3, number:"T3", capacity:4, status:"available", section:"Main"   },
    { id:4, number:"T4", capacity:6, status:"reserved",  section:"Main"   },
    { id:5, number:"T5", capacity:2, status:"available", section:"Patio"  },
    { id:6, number:"T6", capacity:8, status:"available", section:"Private"},
    { id:7, number:"T7", capacity:4, status:"cleaning",  section:"Main"   },
    { id:8, number:"T8", capacity:2, status:"occupied",  section:"Patio"  },
  ],
  orders: [
    { id:1001, tableId:2, items:[{menuItemId:1,qty:2},{menuItemId:2,qty:1}], status:"serving",   total:62.97, time:"18:32", server:"Alex"  },
    { id:1002, tableId:8, items:[{menuItemId:3,qty:1},{menuItemId:5,qty:2}], status:"preparing", total:46.97, time:"18:45", server:"Maria" },
  ],
  reservations: [
    { id:1, name:"Johnson Party", tableId:4, guests:5, date:"2026-05-16", time:"19:00", phone:"555-0101", status:"confirmed" },
    { id:2, name:"Williams",      tableId:1, guests:2, date:"2026-05-16", time:"20:30", phone:"555-0202", status:"confirmed" },
  ],
  inventory: [
    { id:1, item:"Salmon Fillets",      unit:"kg",     quantity:8,  minStock:5,  cost:22.0, supplier:"Fresh Catch Co."  },
    { id:2, item:"Chicken Kiev",     unit:"kg",     quantity:3,  minStock:4,  cost:45.0, supplier:"Prime Meats"      },
    { id:3, item:"Pasta (Pappardelle)", unit:"kg",     quantity:12, minStock:5,  cost:4.5,  supplier:"Italian Foods"    },
    { id:4, item:"House Wine (Case)",   unit:"case",   quantity:2,  minStock:3,  cost:80.0, supplier:"Vineyard Direct"  },
    { id:5, item:"Truffle Oil",         unit:"bottle", quantity:6,  minStock:2,  cost:35.0, supplier:"Gourmet Imports"  },
    { id:6, item:"Romaine Lettuce",     unit:"head",   quantity:20, minStock:10, cost:1.5,  supplier:"Local Farm"       },
  ],

  // ── API methods ──────────────────────────────────────────

  // POST /api/orders
  placeOrder(tableId, items, server) {
    const total = items.reduce((s,c) => s + c.price * c.qty, 0);
    const order = { id: 1000 + this.orders.length + 1, tableId, items: items.map(({menuItemId,qty}) => ({menuItemId,qty})), status:"preparing", total, time: this._now(), server };
    this.orders.push(order);
    // auto-deduct inventory (stock)
    items.forEach(c => {
      const m = this.menuItems.find(x => x.id === c.menuItemId);
      if (m) m.stock = Math.max(0, m.stock - c.qty);
    });
    // mark table occupied
    const t = this.tables.find(x => x.id === tableId);
    if (t) t.status = "occupied";
    return order;
  },

  // PATCH /api/orders/:id/status
  updateOrderStatus(id, status) {
    const o = this.orders.find(x => x.id === id);
    if (!o) return null;
    o.status = status;
    if (status === "completed") {
      const t = this.tables.find(x => x.id === o.tableId);
      if (t) t.status = "cleaning";
    }
    return o;
  },

  // POST /api/reservations
  addReservation(data) {
    const res = { ...data, id: this.reservations.length + 1, status:"confirmed" };
    this.reservations.push(res);
    const t = this.tables.find(x => x.id === data.tableId);
    if (t) t.status = "reserved";
    return res;
  },

  // PATCH /api/tables/:id/status
  updateTableStatus(id, status) {
    const t = this.tables.find(x => x.id === id);
    if (t) t.status = status;
    return t;
  },

  // PATCH /api/inventory/:id
  restockInventory(id, qty) {
    const i = this.inventory.find(x => x.id === id);
    if (i) i.quantity += qty;
    return i;
  },

  // POST /api/menu
  addMenuItem(data) {
    const item = { ...data, id: this.menuItems.length + 1, available:true };
    this.menuItems.push(item);
    return item;
  },

  // PATCH /api/menu/:id/toggle
  toggleMenuItem(id) {
    const m = this.menuItems.find(x => x.id === id);
    if (m) m.available = !m.available;
    return m;
  },

  // GET /api/reports/daily
  getDailyReport() {
    const total = this.orders.reduce((s,o) => s + o.total, 0);
    const completed = this.orders.filter(o => o.status === "completed").length;
    const lowStock = this.inventory.filter(i => i.quantity <= i.minStock);
    return { total, orderCount: this.orders.length, completed, lowStock };
  },

  // helpers
  _now() { return new Date().toLocaleTimeString("en-US",{hour:"2-digit",minute:"2-digit"}); },
  getAvailableTables() { return this.tables.filter(t => t.status === "available"); },
  getLowStockItems()   { return this.inventory.filter(i => i.quantity <= i.minStock); },
};a