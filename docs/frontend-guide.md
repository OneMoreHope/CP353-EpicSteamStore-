# คู่มือ Frontend (`GameStoreClient/` และ `GameStoreServer/wwwroot/`)

## 1. การซิงค์ไฟล์ Frontend

- ไฟล์ที่ ASP.NET Core เสิร์ฟจริงอยู่ที่ `GameStoreServer/wwwroot/` (`index.html`, `api-client.js`, `styles.css`, `favicon.svg`, `robots.txt`, `assets/`)
- โฟลเดอร์ `GameStoreClient/` เก็บไฟล์ต้นฉบับของหน้าเว็บ (`index.html`, `api-client.js`, `styles.css`, `assets/error-illustration.png`) ซึ่งในสถานะปัจจุบันของโปรเจกต์ทั้ง 3 ไฟล์หลักตรงกัน (`hash` เดียวกัน) กับ `GameStoreServer/wwwroot/`

---

## 2. โครงสร้างหน้าจอแบบ Single Page Application (`index.html`)

### 5 มุมมองหลัก (Views)
1. **`#view-store`**: หน้าร้านค้าหลัก ประกอบด้วย Hero Spotlight Carousel, Genre Filter Pills, Quick Sub-filters (`all`, `under1000`, `unowned`, `affordable`), Sort (`featured`, `price-asc`, `price-desc`, `title`), Catalog Grid, Momentum List และ Sidebar Discovery Highlight
2. **`#view-detail`**: หน้ารายละเอียดเกม แสดงแกลเลอรีรูปภาพ, คำอธิบายเกม, สเปกเครื่อง (Min/Rec) และแผงซื้อเกม/เพิ่มลงตะกร้า
3. **`#view-cart`**: หน้าตะกร้าสินค้า แสดงรายการที่รอชำระเงิน, ยอดรวม, ยอด Wallet คงเหลือหลังชำระเงิน และปุ่ม Checkout
4. **`#view-library`**: หน้าคลังเกมของฉัน แสดงรายการเกมที่ครอบครอง (`user_games`), วันที่ได้รับ, ราคาที่ซื้อ, Order ID, ปุ่ม Launch (จำลอง) และปุ่ม Request Refund
5. **`#view-publisher`**: หน้า Publisher Console (แสดงเฉพาะผู้ใช้ที่ `role === 'publisher'`) สำหรับเพิ่มเกมใหม่, แก้ไข/ลบเกมของค่ายตัวเอง, จัดการ multi-genre chips และอัปโหลด/เปลี่ยน/ตั้งภาพปกหลัก/ลบรูปภาพเกม

### 6 Modals
- `#topup-modal`: เติมเงินเข้า Wallet (`POST /users/{id}:topup`)
- `#rename-modal-title` (container modal): เปลี่ยนชื่อบัญชีหรือชื่อค่ายเกม (`PUT /auth/username`)
- `#refund-modal-title` (container modal): ยืนยันการขอคืนเงิน (`POST /orders/{orderId}:refund`)
- `#checkout-modal-title` (container modal): ยืนยันการชำระเงินจากตะกร้า (`POST /users/{id}:buy`)
- `#delete-modal-title` (container modal): ยืนยันการลบเกมหรือรูปภาพ
- `#auth-modal-heading` (container modal): เข้าสู่ระบบ, สมัครสมาชิก, รีเซ็ตรหัสผ่าน และ Quick Demo Account

---

## 3. การทำงานหลักใน `api-client.js`

- **API Base Auto-Detection (`detectApiBase`):**
  - หากเปิดหน้าเว็บจากพอร์ต `5000`, `5150`, หรือ `7150` จะใช้ relative path (`''`)
  - หากเปิดจากพอร์ตอื่น (เช่น live preview) จะลองเชื่อมต่อ `http://localhost:5150`, `https://localhost:7150`, `http://localhost:5000` ตามลำดับ
- **การแนบ Header (`apiFetch`):** ส่ง `X-User-Id` จาก `state.userId` ไปกับทุกคำขอเมื่อมีการล็อกอิน และตัดข้อความ error ให้เหลือบรรทัดแรกไม่เกิน 160 ตัวอักษรสำหรับแสดงใน UI
- **การเก็บ State ฝั่ง Client (`localStorage` / `sessionStorage`):**
  - `vault_user_id`: เก็บ ID ผู้ใช้ที่ล็อกอินอยู่ (หรือ `'guest'`)
  - `vault_cart_ids`: เก็บ array ของ `gameId` ในตะกร้าสินค้า
  - `vault_custom_descriptions`: เก็บคำอธิบายเกมที่กรอกเพิ่มจากหน้า Publisher ฝั่ง client
- **การแสดงผลสกุลเงินและรูปภาพ:**
  - `formatCurrency(val)` แสดงยอดเงินเป็นรูปแบบ `x,xxx.xx THB`
  - `resolveImageUrl(img)` ต่อ `resolvedBaseUrl + img.url` พร้อม query `?v=...` เพื่อป้องกัน cache รูปเก่า
  - `FALLBACK_IMAGE` ใช้ `assets/error-illustration.png` เมื่อเกมไม่มีรูปภาพ
- **การกรองและสลับหมวดหมู่ (`parseGenres`):** แยกแท็กหมวดหมู่ที่คั่นด้วย `,` และรองรับการคลิกซ้ำที่ปุ่มหมวดหมู่เพื่อยกเลิกตัวกรองกลับเป็น `All Categories`
