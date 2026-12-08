/* ============================================================
   Aero 產品平台 — SPA (Hash Router)
   Routes: #/products | #/inquiry | #/admin
   ============================================================ */

const API_BASE = "";

// ---- State (persists across route changes) ----
let draftItems = [];            // 詢價暫存清單（跨路由保留）
let productList = [];           // 詢價頁選單用（已過濾 active）
let inquiryLoaded = false;      // 避免重複載入詢價單列表

// ============================================================
// User Panel (共用)
// ============================================================
function getCurrentUser() {
  try {
    return JSON.parse(localStorage.getItem("aero_user") || "null");
  } catch {
    return null;
  }
}

function renderUserPanel() {
  const container = document.getElementById("user-panel");
  if (!container) return;
  const user = getCurrentUser();
  if (user) {
    container.innerHTML = `
      <span>登入中：<strong>${user.display_name}</strong> (${user.role})</span>
      <button type="button" id="btn-logout">登出</button>
    `;
    document.getElementById("btn-logout").addEventListener("click", () => {
      localStorage.removeItem("aero_user");
      renderUserPanel();
    });
  } else {
    container.innerHTML = `
      <input type="text" id="login-user" placeholder="帳號" value="jack" />
      <input type="password" id="login-pass" placeholder="密碼" value="aero123" />
      <button type="button" id="btn-login">登入</button>
    `;
    document.getElementById("btn-login").addEventListener("click", async () => {
      const username = document.getElementById("login-user").value;
      const password = document.getElementById("login-pass").value;
      try {
        const res = await fetch(`${API_BASE}/api/auth/login`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ username, password }),
        });
        if (!res.ok) {
          const errData = await res.json();
          alert(`登入失敗：${JSON.stringify(errData.detail)}`);
          return;
        }
        const userData = await res.json();
        localStorage.setItem("aero_user", JSON.stringify(userData));
        renderUserPanel();
      } catch (err) {
        alert(`登入錯誤：${err.message}`);
      }
    });
  }
}

// ============================================================
// Router
// ============================================================
const VIEWS = {
  "/products": "view-products",
  "/inquiry":  "view-inquiry",
  "/admin":    "view-admin",
};

const PAGE_TITLES = {
  "/products": "Aero 新品展示平台",
  "/inquiry":  "Aero 客戶詢價中心",
  "/admin":    "Aero 產品平台管理後台",
};

const HEADER_CLASSES = {
  "/products": "",
  "/inquiry":  "route-inquiry",
  "/admin":    "route-admin",
};

function getRoute() {
  const hash = window.location.hash;
  const route = hash.startsWith("#") ? hash.slice(1) : "/products";
  return VIEWS[route] ? route : "/products";
}

function navigate(route) {
  // Hide all views
  Object.values(VIEWS).forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.style.display = "none";
  });

  // Show current view
  const viewId = VIEWS[route];
  const view = document.getElementById(viewId);
  if (view) view.style.display = "";

  // Update header style + title
  const header = document.getElementById("app-header");
  header.className = "header-spa " + (HEADER_CLASSES[route] || "");
  document.getElementById("page-title").textContent = PAGE_TITLES[route] || "Aero 產品平台";
  document.title = PAGE_TITLES[route] || "Aero 產品平台";

  // Update nav active state
  document.querySelectorAll("#main-nav a").forEach((a) => {
    a.classList.toggle("active", a.dataset.route === route);
  });

  // Load data for the route
  if (route === "/products") loadProducts();
  if (route === "/inquiry") initInquiryView();
  if (route === "/admin")   initAdminView();
}

function router() {
  navigate(getRoute());
}

// ============================================================
// Products View
// ============================================================
async function loadProducts() {
  const categoryEl = document.getElementById("category-select");
  const keywordEl  = document.getElementById("keyword-input");
  const grid       = document.getElementById("product-grid");

  const params = new URLSearchParams();
  params.set("active_only", "true");
  const category = categoryEl ? categoryEl.value : "全部";
  if (category && category !== "全部") params.set("category", category);
  const keyword = keywordEl ? keywordEl.value.trim() : "";
  if (keyword) params.set("keyword", keyword);

  grid.textContent = "載入中...";
  try {
    const res = await fetch(`${API_BASE}/api/products?${params.toString()}`);
    const products = await res.json();
    if (!products.length) {
      grid.innerHTML = "<p>找不到符合條件的產品。</p>";
      return;
    }
    grid.innerHTML = products.map((p) => `
      <div class="product-card">
        <img src="${p.image_url}" alt="${p.name}" />
        <h3>${p.name}</h3>
        <div class="muted">編號：${p.id} ｜ 分類：${p.category}</div>
        <p>${p.specs}</p>
        <div class="price-text">NT$ ${p.price.toLocaleString()}</div>
        <div style="margin-top:8px; display:flex; gap:6px;">
          <button type="button" onclick="addToDraft('${p.id}', '${p.name.replace(/'/g,"\\'")}', ${p.price})">加入暫存清單</button>
          <button type="button" onclick="goToInquiry('${p.id}')">立即詢價</button>
        </div>
      </div>
    `).join("");
  } catch (err) {
    grid.innerHTML = `<p style="color:red;">載入產品失敗：${err.message}</p>`;
  }
}

function addToDraft(id, name, price) {
  draftItems.push({ id, name, price: Number(price) });
  renderDraftList();
}

function renderDraftList() {
  const ul = document.getElementById("draft-list");
  if (!ul) return;
  if (!draftItems.length) {
    ul.innerHTML = '<li class="muted">尚未加入任何產品</li>';
    return;
  }
  ul.innerHTML = draftItems
    .map((item, idx) => `<li>#${idx + 1} [${item.id}] ${item.name} - NT$ ${item.price.toLocaleString()}</li>`)
    .join("");
}

function goToInquiry(productId) {
  // Store the preselected product, then navigate
  sessionStorage.setItem("preselect_product", productId);
  window.location.hash = "#/inquiry";
}

// ============================================================
// Inquiry View
// ============================================================
async function initInquiryView() {
  await loadProductOptions();
  loadInquiries();

  // Bind events only once
  const form = document.getElementById("inquiry-form");
  if (form && !form.dataset.bound) {
    form.dataset.bound = "1";
    document.getElementById("product-select").addEventListener("change", updateEstimate);
    document.getElementById("quantity").addEventListener("input", updateEstimate);
    form.addEventListener("submit", handleInquirySubmit);
  }
}

async function loadProductOptions() {
  const select = document.getElementById("product-select");
  const res = await fetch(`${API_BASE}/api/products?active_only=true`);
  productList = await res.json();

  select.innerHTML = productList
    .map((p) => `<option value="${p.id}">${p.id} - ${p.name} (NT$ ${p.price.toLocaleString()})</option>`)
    .join("");

  // Check for preselected product (from "立即詢價" button or sessionStorage)
  const preselected = sessionStorage.getItem("preselect_product");
  if (preselected && productList.some((p) => p.id === preselected)) {
    select.value = preselected;
  }
  sessionStorage.removeItem("preselect_product");

  updateEstimate();
}

function updateEstimate() {
  const select   = document.getElementById("product-select");
  const qtyInput = document.getElementById("quantity");
  const selected = productList.find((p) => p.id === select.value);
  if (!selected) return;

  const unitPrice = Number(selected.price);
  const qty       = Number(qtyInput.value) || 1;
  const subtotal  = unitPrice * qty;

  const shippingFee = 150;
  const total       = subtotal + shippingFee;

  document.getElementById("unit-price").textContent = `NT$ ${unitPrice.toLocaleString()}`;
  document.getElementById("estimated-total").textContent = `NT$ ${total.toLocaleString()}`;
  document.getElementById("estimated-total").dataset.rawTotal = total;
}

async function loadInquiries() {
  const tbody = document.getElementById("inquiry-tbody");
  const res   = await fetch(`${API_BASE}/api/inquiries`);
  const rows  = await res.json();
  if (!rows.length) {
    tbody.innerHTML = '<tr><td colspan="8">目前沒有詢價紀錄。</td></tr>';
    return;
  }
  tbody.innerHTML = rows.map((r) => `
    <tr>
      <td>#${r.id}</td>
      <td>${r.customer_name}<br /><span class="muted">${r.company}</span></td>
      <td>${r.product_name} (${r.product_id})</td>
      <td>${r.quantity}</td>
      <td>NT$ ${Number(r.estimated_total).toLocaleString()}</td>
      <td><strong>${r.status}</strong></td>
      <td>${r.admin_reply || '<span class="muted">尚未回覆</span>'}</td>
      <td>${r.created_at}</td>
    </tr>
  `).join("");
}

async function handleInquirySubmit(event) {
  event.preventDefault();
  const msg      = document.getElementById("form-message");
  msg.textContent = "送出中...";

  const rawTotal = document.getElementById("estimated-total").dataset.rawTotal || "0";
  const payload  = {
    customer_name:   document.getElementById("customer-name").value.trim(),
    company:         document.getElementById("company").value.trim(),
    email:           document.getElementById("email").value.trim(),
    product_id:      document.getElementById("product-select").value,
    quantity:        Number(document.getElementById("quantity").value),
    estimated_total: Number(rawTotal),
    notes:           document.getElementById("notes").value.trim(),
  };

  try {
    const res = await fetch(`${API_BASE}/api/inquiries`, {
      method:  "POST",
      headers: { "Content-Type": "application/json" },
      body:    JSON.stringify(payload),
    });
    if (!res.ok) {
      const err = await res.json();
      msg.style.color   = "red";
      msg.textContent   = `送出失敗：${err.detail || res.status}`;
      return;
    }
    msg.style.color = "green";
    msg.textContent = "詢價單已成功送出，我們將盡快與您聯繫！";
    document.getElementById("inquiry-form").reset();
    document.getElementById("quantity").value = "2";
    updateEstimate();
    loadInquiries();
  } catch (err) {
    msg.style.color = "red";
    msg.textContent = `送出失敗：${err.message}`;
  }
}

// ============================================================
// Admin View
// ============================================================
async function initAdminView() {
  loadAdminProducts();
  loadAdminInquiries();
}

async function loadAdminProducts() {
  const tbody = document.getElementById("admin-products-tbody");
  const res   = await fetch(`${API_BASE}/api/products`);
  const products = await res.json();
  tbody.innerHTML = products.map((p) => `
    <tr>
      <td>${p.id}</td>
      <td>${p.name}</td>
      <td>${p.category}</td>
      <td>${p.is_active ? '<span class="badge-on">上架中</span>' : '<span class="badge-off">已下架</span>'}</td>
      <td>
        <input type="number" id="price-${p.id}" value="${p.price}" min="0" style="width:100px;" />
      </td>
      <td>
        <button type="button" onclick="savePrice('${p.id}')">更新定價</button>
        <button type="button" onclick="toggleActive('${p.id}', ${!p.is_active})">
          ${p.is_active ? "設為下架" : "重新上架"}
        </button>
      </td>
    </tr>
  `).join("");
}

async function savePrice(productId) {
  const price = Number(document.getElementById(`price-${productId}`).value);
  const res = await fetch(`${API_BASE}/api/products/${encodeURIComponent(productId)}`, {
    method:  "PATCH",
    headers: { "Content-Type": "application/json" },
    body:    JSON.stringify({ price }),
  });
  if (res.ok) {
    alert(`已更新 ${productId} 定價為 NT$ ${price}`);
    loadAdminProducts();
  } else {
    alert("更新定價失敗");
  }
}

async function toggleActive(productId, nextActive) {
  const res = await fetch(`${API_BASE}/api/products/${encodeURIComponent(productId)}`, {
    method:  "PATCH",
    headers: { "Content-Type": "application/json" },
    body:    JSON.stringify({ is_active: nextActive }),
  });
  if (res.ok) {
    alert(`已將 ${productId} 狀態改為：${nextActive ? "上架中" : "已下架"}`);
    loadAdminProducts();
  } else {
    alert("切換上下架失敗");
  }
}

async function loadAdminInquiries() {
  const tbody = document.getElementById("admin-inquiries-tbody");
  const res   = await fetch(`${API_BASE}/api/inquiries`);
  const rows  = await res.json();
  if (!rows.length) {
    tbody.innerHTML = '<tr><td colspan="7">目前沒有詢價單。</td></tr>';
    return;
  }
  tbody.innerHTML = rows.map((r) => `
    <tr>
      <td>#${r.id}</td>
      <td>${r.customer_name}<br /><span class="muted">${r.company}</span><br /><span class="muted">${r.email}</span></td>
      <td>${r.product_name}<br />數量：${r.quantity}</td>
      <td>NT$ ${Number(r.estimated_total).toLocaleString()}</td>
      <td>
        <select id="status-${r.id}">
          <option value="待處理" ${r.status === "待處理" ? "selected" : ""}>待處理</option>
          <option value="報價中" ${r.status === "報價中" ? "selected" : ""}>報價中</option>
          <option value="已回覆" ${r.status === "已回覆" ? "selected" : ""}>已回覆</option>
          <option value="已結案" ${r.status === "已結案" ? "selected" : ""}>已結案</option>
        </select>
      </td>
      <td>
        <textarea id="reply-${r.id}" rows="2" style="width:220px;">${r.admin_reply || ""}</textarea>
      </td>
      <td>
        <button type="button" onclick="saveInquiryReply(${r.id})">儲存回覆</button>
      </td>
    </tr>
  `).join("");
}

async function saveInquiryReply(inquiryId) {
  const status      = document.getElementById(`status-${inquiryId}`).value;
  const admin_reply = document.getElementById(`reply-${inquiryId}`).value.trim();
  const res = await fetch(`${API_BASE}/api/inquiries/${inquiryId}`, {
    method:  "PATCH",
    headers: { "Content-Type": "application/json" },
    body:    JSON.stringify({ status, admin_reply }),
  });
  if (res.ok) {
    alert(`已更新詢價單 #${inquiryId}`);
    loadAdminInquiries();
  } else {
    alert("更新詢價單失敗");
  }
}

// ============================================================
// Bootstrap
// ============================================================
document.addEventListener("DOMContentLoaded", () => {
  renderUserPanel();
  renderDraftList();

  // Bind nav clicks — no page reload
  document.querySelectorAll("#main-nav a").forEach((a) => {
    a.addEventListener("click", (e) => {
      e.preventDefault();
      window.location.hash = a.getAttribute("href");
    });
  });

  // Bind products-view controls
  document.getElementById("btn-search").addEventListener("click", loadProducts);
  document.getElementById("category-select").addEventListener("change", loadProducts);

  // Handle hash changes (back/forward navigation)
  window.addEventListener("hashchange", router);

  // Initial route
  if (!window.location.hash) {
    window.location.hash = "#/products";
  } else {
    router();
  }
});
