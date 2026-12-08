# BUGFIX.md — Aero 產品平台 Bug 修復紀錄

## Bug #1：詢價試算金額字串串接

**原因**
`updateEstimate()` 中 `selected.price` 未明確轉為數字型別，若在某些環境下 `price` 以字串傳入，`+` 運算子會觸發字串串接（例如 `890 + "150"` 產生 `"890150"` 而非 `1040`）。

**修改檔案**
`frontend/js/inquiry.js`（原 MPA）→ 整合後位於 `frontend/js/app.js`

**修法**
```js
// Before
const unitPrice = selected.price;
const qty = Number(qtyInput.value || 1);

// After
const unitPrice = Number(selected.price);
const qty = Number(qtyInput.value) || 1;
```
確保所有運算子兩側均為數字型別，`shippingFee = 150`（數字常數）不加引號，避免字串串接。

---

## Bug #2：下架商品仍可送出詢價單

**原因**
`inquiry_service.py` 的 `create_inquiry()` 只驗證產品是否存在，未驗證 `is_active` 狀態，導致前端下架的商品仍可透過直接 POST `/api/inquiries` 建立詢價單。

**修改檔案**
`backend/app/services/inquiry_service.py`

**修法**
```python
# 新增 is_active 檢查
if not product.get("is_active", True):
    raise ValueError(f"產品 {payload['product_id']} 目前未上架，無法詢價")
```
前端已透過 `?active_only=true` 過濾選單，後端補上驗證作為防線，同時防止繞過前端直接發送 API 請求。

---

## Bug #3：登入欄位名稱錯誤（422 報錯）

**原因**
`frontend/js/common.js` 登入送出時，`body` 使用 `account` 欄位，但後端 `LoginRequest` 期待 `username`，導致 Pydantic 驗證失敗回傳 HTTP 422。

**修改檔案**
`frontend/js/common.js`（原 MPA）→ 整合後位於 `frontend/js/app.js`

**修法**
```js
// Before
body: JSON.stringify({ account: username, password }),

// After
body: JSON.stringify({ username, password }),
```

---

## SPA 重構紀錄

### 重構目標
將三頁式 MPA（`index.html`、`inquiry.html`、`admin.html`）合併為單頁應用程式（SPA），共用 Header 與 User Panel，以 Hash Router 切換路由。

### 技術決策

| 項目 | MPA（舊） | SPA（新） |
|------|-----------|-----------|
| 路由 | 多個 HTML 檔，整頁重載 | Hash Router：`#/products`、`#/inquiry`、`#/admin` |
| Header | 三種顏色各自定義（`header-jack`、`header-merry`、`header-admin`） | 統一 `.header-spa`，依路由套用 CSS class |
| User Panel | 每頁各自初始化，切頁需重新登入 | 共用狀態，localStorage 保持登入 |
| 詢價暫存清單 | 切換頁面後清空 | `draftItems` 陣列跨路由保留 |
| 重新整理 | 回到起點 | Hash 路由保留，重整停在同一路由 |
| JS 檔案 | `common.js` + `products.js` + `inquiry.js` + `admin.js` | 合併為 `app.js` |
| 立即詢價 | 導向 `inquiry.html?product=P101`（新頁面） | `sessionStorage` 傳遞預選產品，`window.location.hash` 切換路由 |

### 新增檔案
- `frontend/js/app.js` — SPA 主程式（Router + 所有 View 邏輯）
- `api/index.py` — Vercel 部署入口

### 修改檔案
- `frontend/index.html` — 合併三頁 HTML，加入三個 `<main>` 區塊切換
- `frontend/css/style.css` — 新增 `.header-spa`、`.header-spa.route-*`
- `backend/app/main.py` — 移除舊式 StaticFiles mount，改用明確靜態目錄 + SPA catch-all
- `vercel.json` — Vercel 部署設定

### 刪除檔案
- `frontend/inquiry.html`（已合併入 SPA）
- `frontend/admin.html`（已合併入 SPA）
- `frontend/js/common.js`、`products.js`、`inquiry.js`、`admin.js`（合併為 `app.js`）

### Legacy 相容
- `GET /inquiry.html` → 307 Redirect → `/#/inquiry`
- `GET /admin.html` → 307 Redirect → `/#/admin`

---

## 部署準備

- `vercel.json`：`/api/*` 導向 `api/index.py`（FastAPI），靜態資源直接回應，其餘回傳 SPA shell
- `api/index.py`：Vercel serverless 入口，import FastAPI app，新增 SPA fallback 路由
- `requirements.txt`：新增 `python-multipart`（Vercel 環境需要）
- `.gitignore`：已確認排除 `.env` 與 `__pycache__/`
- `__pycache__/`：已刪除現有快取資料夾
