# Lịch Cúp Điện

Ứng dụng đa nền tảng (Android, iOS, Web) theo dõi lịch ngừng/giảm cung cấp điện EVNSPC, xây bằng **Expo SDK 58 + Expo Router + TypeScript**.

## Yêu cầu

- Node.js 20+
- npm
- Expo Go trên điện thoại (tuỳ chọn) hoặc trình duyệt cho bản Web
- Android Studio / Xcode nếu chạy emulator/simulator

## Cài đặt

```bash
cd E:\lichcupdien
npm install
copy .env.example .env
```

Điền các biến trong `.env` nếu đã có backend proxy. Production Web và APK không dùng `localhost` / `127.0.0.1`.

## Chạy ứng dụng

```bash
# Menu chọn nền tảng
npx expo start

# Android
npm run android

# iOS (cần macOS + Xcode; trên Windows dùng Expo Go)
npm run ios

# Web
npm run web
```

Sau `npx expo start`:

- Android: nhấn `a` hoặc quét QR bằng Expo Go
- iOS: nhấn `i` (macOS) hoặc quét QR bằng Camera / Expo Go
- Web: nhấn `w` hoặc mở URL local do Metro in ra

## Cấu trúc thư mục

```
src/
  app/                 # Expo Router (route)
  screens/             # Màn hình
  components/          # UI dùng lại
  services/            # Adapter GPS, Open-Meteo, banner, lịch, EVNSPC, thông báo
  hooks/
  config/
  types/
  store/
server/                # Proxy Node (EVNSPC, ngày lễ) — deploy HTTPS riêng
admin/                 # Công cụ nội bộ lên lịch thông báo (không gắn menu user)
public/banners.example.json
public/notifications-queue.example.json
vercel.json            # Build Expo Web SPA trên Vercel
```

## Biến môi trường

Xem đầy đủ trong [`.env.example`](./.env.example).

### Bắt buộc trên Vercel (Web client)

Đặt tại Vercel → Project → Settings → Environment Variables, rồi Redeploy. Các biến `EXPO_PUBLIC_*` được nhúng lúc **build**.

| Biến | Giá trị production |
| --- | --- |
| `EXPO_PUBLIC_OUTAGES_SNAPSHOT_URL` | `https://raw.githubusercontent.com/vominhtuantbag/lichcupdien/data/outages-latest.json` (hoặc Release `.../releases/download/outages-latest/outages-latest.json`). Đổi file không cần redeploy Vercel. |
| `EXPO_PUBLIC_EVNSPC_PROXY_URL` | URL HTTPS của EVNSPC proxy nếu chưa dùng snapshot |
| `EXPO_PUBLIC_USE_MOCK_OUTAGES` | `false` |
| `EXPO_PUBLIC_HOLIDAYS_PROXY_URL` | URL HTTPS của holidays proxy (khuyến nghị) |
| `EXPO_PUBLIC_GOOGLE_CALENDAR_API_KEY` | Tuỳ chọn nếu chưa có holidays proxy. Ưu tiên để key trên server. |

### Tuỳ chọn trên Vercel

| Biến | Ý nghĩa |
| --- | --- |
| `EXPO_PUBLIC_BANNER_JSON_URL` | JSON 5 banner (GitHub Raw / Supabase / Firebase) |
| `EXPO_PUBLIC_BANNER_AUTO_SCROLL` | Tự cuộn carousel |
| `EXPO_PUBLIC_WEATHER_CACHE_TTL_MS` | Cache thời tiết client (mặc định 30 phút) |
| `EXPO_PUBLIC_NOTIFICATIONS_API_URL` | API lịch sử / đăng ký push |
| `EXPO_PUBLIC_NOTIFICATIONS_SNAPSHOT_URL` | `https://raw.githubusercontent.com/vominhtuantbag/lichcupdien/data/notifications-latest.json`. Đổi file không cần redeploy Vercel. |
| `EXPO_PUBLIC_EAS_PROJECT_ID` | EAS project id |
| `EXPO_PUBLIC_SUPABASE_URL` | URL project Supabase để app đăng ký Expo Push Token và đồng bộ `device_states` |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | Anon key công khai. Không đưa service role lên Vercel. |
| `EXPO_PUBLIC_ADMIN_EMAIL` | Email duy nhất được vào `/admin`. Khớp sau khi đăng nhập Supabase Auth. |

### Chỉ đặt trên máy chạy proxy (không đưa lên Vercel client)

| Biến | Ý nghĩa |
| --- | --- |
| `GOOGLE_CALENDAR_API_KEY` | Key server cho `server/holidays-proxy.mjs` (không bắt buộc; thiếu key thì proxy đọc ICS công khai) |
| `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` / `EXPO_ACCESS_TOKEN` | GitHub Actions secrets để đọc token và gửi Expo Push |

Khi build production, `src/config/env.ts` loại URL `localhost`, `127.0.0.1` và `http://` để bản Vercel / APK không gọi máy local. Nếu `EXPO_PUBLIC_OUTAGES_SNAPSHOT_URL` trống lúc release, app dùng snapshot GitHub mặc định `https://raw.githubusercontent.com/vominhtuantbag/lichcupdien/data/outages-latest.json`. Chỉ báo **Chưa cấu hình** khi cả proxy lẫn snapshot đều không dùng được.

### EAS Build (APK preview / production)

`.env` local bị gitignore nên **không** lên máy EAS. Profile `preview` (APK) và `production` trong [`eas.json`](./eas.json) đã gắn `environment` tương ứng và các URL snapshot HTTPS công khai.

Trước khi build lại APK, dán thêm vào Expo → Project → Environment variables cho **preview** và **production**:

| Biến | Giá trị |
| --- | --- |
| `EXPO_PUBLIC_OUTAGES_SNAPSHOT_URL` | `https://raw.githubusercontent.com/vominhtuantbag/lichcupdien/data/outages-latest.json` |
| `EXPO_PUBLIC_NOTIFICATIONS_SNAPSHOT_URL` | `https://raw.githubusercontent.com/vominhtuantbag/lichcupdien/data/notifications-latest.json` |
| `EXPO_PUBLIC_USE_MOCK_OUTAGES` | `false` |
| `EXPO_PUBLIC_EAS_PROJECT_ID` | `a38b6963-d9c7-46c8-a882-7de7b1e32c0b` |
| `EXPO_PUBLIC_SUPABASE_URL` | URL project Supabase |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | Anon / publishable key |
| `EXPO_PUBLIC_HOLIDAYS_PROXY_URL` | URL HTTPS holidays proxy nếu có |
| `EXPO_PUBLIC_EVNSPC_PROXY_URL` | URL HTTPS EVNSPC proxy nếu chưa dùng snapshot |

Không dán `http://127.0.0.1:8787` hay `http://127.0.0.1:8789` vào EAS.

## Deploy Vercel (Web)

Repo đã có [`vercel.json`](./vercel.json):

- Build: `npx expo export -p web`
- Output: `dist`
- SPA rewrite về `/`

Trang `/admin` dùng cùng bản web. Trên Vercel cần thêm `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY` và `EXPO_PUBLIC_ADMIN_EMAIL`. Không đặt `SUPABASE_SERVICE_ROLE_KEY` hay GitHub PAT trên Vercel client.

Các proxy EVNSPC / ngày lễ **không chạy chung** trên Vercel static client. Deploy chúng ra host HTTPS riêng (Render, Railway, Fly.io, VPS), rồi dán URL vào biến Vercel ở trên. Thời tiết gọi thẳng Open-Meteo, không cần proxy.

Local:

```bash
node server/evnspc-proxy/index.mjs
node server/holidays-proxy.mjs
```

## Chỉnh 5 banner bằng Google Sheets / JSON

1. Tạo Google Sheet với các cột: `id`, `title`, `subtitle`, `imageUrl`, `accent`, `link`, `linkType`.
2. Xuất JSON (Apps Script `doGet` trả `ContentService` JSON, hoặc dùng tiện ích Sheet → JSON).
3. Host file JSON công khai (GitHub Raw, Supabase Storage, Firebase Hosting).
4. Gán URL vào `EXPO_PUBLIC_BANNER_JSON_URL`.
5. Mẫu dữ liệu: [`public/banners.example.json`](./public/banners.example.json).

`linkType = internal` mở route trong app (`/search`, `/facilities`). `linkType = external` mở trình duyệt.

Khi URL trống hoặc lỗi mạng, app dùng `src/config/defaultBanners.ts` và cache AsyncStorage.

## GPS & Web

- Khi mở app lần đầu, nếu chưa cấp quyền vị trí sẽ hiện modal yêu cầu bật GPS.
- Native dùng `expo-location` + reverse geocoding để lấy phường/xã.
- Web: Geolocation trình duyệt; reverse geocode qua Nominatim; luôn có fallback chọn tay phường/xã.

## Nguồn dữ liệu

- **Trang chủ và chi tiết thời tiết:** Open-Meteo trực tiếp (`https://api.open-meteo.com/v1/forecast`, `timezone=Asia/Bangkok`, `forecast_days=15`), cache TTL 30 phút theo tọa độ/xã phường. Mất mạng thì hiện cache hoặc trạng thái rõ. Màn `/weather-detail` có 2 thẻ quảng cáo xen sau ngày 5 và 10, pha trăng offline; hiệu ứng giờ tôn trọng `prefers-reduced-motion`.
- **Lịch vạn niên:** âm lịch, Can Chi, giờ hoàng đạo tính offline. Không scrape 24h.
- **Ngày lễ:** proxy Google Calendar, hoặc API key nếu có; thiếu key/proxy thì dùng danh sách offline.
- **EVNSPC:** ưu tiên snapshot `EXPO_PUBLIC_OUTAGES_SNAPSHOT_URL` (GitHub nhánh `data` / Release), lọc `company` + `unit` trên client. Không có snapshot thì dùng proxy. App không gọi `cskh.evnspc.vn` từ trình duyệt để lấy lịch cúp. Workflow `.github/workflows/sync-outages.yml` cập nhật `outages-latest.json` lúc 00:00 giờ Việt Nam.
- **Tài khoản & Quản trị:** Cá nhân cho đăng ký / đăng nhập Supabase Auth Email + Password. [`/admin`](./src/app/admin.tsx) (cũng chạy tại `cupdien.vercel.app/admin`) chỉ mở khi `user.email === EXPO_PUBLIC_ADMIN_EMAIL`. Tài khoản thường vào thẳng `/admin` sẽ thấy thông báo không có quyền và nút quay về Trang chủ. Mục **Quản trị** trên Cá nhân chỉ hiện với đúng email admin. Năm menu: Tổng quan, Lịch cúp điện, Thông báo & Lịch gửi, Banner, Người dùng & Gói VIP. Client chỉ dùng anon key; không nhúng `SUPABASE_SERVICE_ROLE_KEY` hay GitHub PAT. Hàng đợi thông báo vẫn có thể tạo bằng [`admin/notifications-scheduler.html`](./admin/notifications-scheduler.html) (hoặc `/admin-notifications`), upload `notifications-queue.json` lên nhánh `data`. Workflow `.github/workflows/dispatch-notifications.yml` chạy mỗi 30 phút, xuất `notifications-latest.json` và đánh dấu `sent`. App đọc `EXPO_PUBLIC_NOTIFICATIONS_SNAPSHOT_URL`, lọc theo Địa điểm yêu thích, hiện trong chuông Trang chủ. Mỗi thiết bị có `device_id` UUID (localStorage trên Web, AsyncStorage trên mobile); `read_ids`, `app_installed_at`, `badge_cleared_at`, `last_seen_at` đồng bộ với bảng Supabase `device_states` (xem [`supabase/device_states.sql`](./supabase/device_states.sql)). Mobile lưu `app_installed_at` lần đầu mở app, bỏ qua badge tin cũ trước mốc đó, bật chấm đỏ khi nhận push hoặc có tin mới sau lần đồng bộ trước. Mở chuông hoặc đọc hết sẽ xóa badge. Web giữ lịch sử trong chuông để xem nhanh và không bật chấm đỏ dồn ứ. Mất mạng thì dùng trạng thái cục bộ.
- **Cảnh báo tự động:** `sync-outages.yml` lúc 00:00 VN so sánh lịch cúp theo `company` + `unit`, ghi `outage-alerts-queue.json`. `dispatch-scheduled.yml` lúc 06:00 VN gom cảnh báo cúp trong ngày, lúc 19:00 VN kiểm tra dự báo ngày mai (`>= 36°C` / `<= 20°C`), hợp nhất vào `notifications-latest.json` và giữ tin thủ công `sent`/`sentAt`. Push chỉ gửi khi có secrets Supabase + `EXPO_ACCESS_TOKEN`. Người dùng bật/tắt 4 kênh `outage` / `weather` / `tips` / `promo` và đổi ngưỡng nhiệt độ trong Cá nhân → Cài đặt thông báo.

Khi mất mạng, app hiện cache gần nhất hoặc thông báo trạng thái, không dùng số liệu giả (trừ khi `EXPO_PUBLIC_USE_MOCK_OUTAGES=true` lúc dev).

## EVNSPC — không scrape trực tiếp từ app/trình duyệt

Cổng CSKH EVNSPC dùng HTML, CORS và cơ chế bảo mật/xác thực. App **không** gọi thẳng trang này từ trình duyệt hoặc WebView để lấy JSON lịch cúp.

Repo đã kèm proxy tại `server/evnspc-proxy` (cache TTL 45 phút):

```bash
node server/evnspc-proxy/index.mjs
node server/evnspc-proxy/test-tinh-bien.mjs
```

Local: `EXPO_PUBLIC_EVNSPC_PROXY_URL=http://127.0.0.1:8787`. Production / APK: snapshot GitHub HTTPS, hoặc URL proxy HTTPS.

Endpoint:

- `GET {EXPO_PUBLIC_EVNSPC_PROXY_URL}/companies`
- `GET {EXPO_PUBLIC_EVNSPC_PROXY_URL}/units?companyId=&company=`
- `GET {EXPO_PUBLIC_EVNSPC_PROXY_URL}/outages?companyId=&unitId=&company=&unit=&from=&to=`
- `GET {EXPO_PUBLIC_EVNSPC_PROXY_URL}/customer?code=` (tuỳ chọn; mã khách hàng thường cần xác thực chính chủ)

Khi snapshot hoặc proxy lỗi, Trang chủ giữ cache cũ và chỉ hiện `Cập nhật lúc HH:mm DD/MM` nếu đã từng có dữ liệu. Nút **Cập nhật** ép tải lại `outages-latest.json`. Map `company` / `unit` được giữ khi thêm cơ sở; đổi cơ sở mặc định sẽ ghi lại AsyncStorage và làm mới lịch tuần.

## Kiểm tra chất lượng

```bash
npx @expo/agent-cli typecheck
npx @expo/agent-cli lint
npx expo export --platform web
```
