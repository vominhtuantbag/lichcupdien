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

Điền các biến trong `.env` nếu đã có backend proxy. App vẫn chạy được khi để trống nhờ mock/fallback.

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
- Web: nhấn `w` hoặc mở URL localhost do Metro in ra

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
public/banners.example.json
```

## Biến môi trường

Xem đầy đủ trong [`.env.example`](./.env.example).

| Biến | Ý nghĩa |
| --- | --- |
| `EXPO_PUBLIC_BANNER_JSON_URL` | JSON 5 banner (GitHub Raw / Supabase / Firebase) |
| `EXPO_PUBLIC_BANNER_AUTO_SCROLL` | Tự cuộn carousel |
| `EXPO_PUBLIC_WEATHER_CACHE_TTL_MS` | Cache thời tiết Open-Meteo (mặc định 30 phút) |
| `EXPO_PUBLIC_CALENDAR_PROXY_URL` | Proxy lịch vạn niên 24h |
| `EXPO_PUBLIC_HOLIDAYS_PROXY_URL` | Proxy ngày lễ |
| `EXPO_PUBLIC_GOOGLE_CALENDAR_API_KEY` | Google Calendar Holidays (dev) |
| `EXPO_PUBLIC_EVNSPC_PROXY_URL` | Proxy lịch cúp EVNSPC |
| `EXPO_PUBLIC_NOTIFICATIONS_API_URL` | API lịch sử / đăng ký push |
| `GOOGLE_CALENDAR_API_KEY` | Key server cho proxy ngày lễ |
| `EXPO_PUBLIC_WEATHER_PROXY_URL` | Deprecated — không còn dùng |
| `WINDY_API_KEY` | Deprecated — không còn dùng |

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

## Nguồn dữ liệu ngoài (qua proxy)

App không scrape HTML trực tiếp từ trình duyệt (CORS). Hãy dựng backend nhỏ:

- Open-Meteo (trực tiếp, không cần API key): https://api.open-meteo.com/v1/forecast — Trang chủ lấy current; màn hình `/weather-detail` lấy thêm hourly 24 giờ và daily 15 ngày.
- Lịch vạn niên: https://www.24h.com.vn/lich-van-nien-c936.html
- EVNSPC: https://cskh.evnspc.vn/TraCuu/LichNgungGiamCungCapDien
- Ngày lễ Google Calendar: `node server/holidays-proxy.mjs` rồi đặt `EXPO_PUBLIC_HOLIDAYS_PROXY_URL=http://127.0.0.1:8789`. Proxy gọi Calendar API khi có `GOOGLE_CALENDAR_API_KEY`, nếu không thì đọc lịch ICS công khai. App cache theo tháng và có fallback offline.

`EXPO_PUBLIC_WEATHER_PROXY_URL` và `WINDY_API_KEY` đã deprecated. Khi mất mạng hoặc Open-Meteo lỗi, app hiện cache gần nhất hoặc thông báo **Chưa có dữ liệu mới** thay vì số liệu giả. Bấm chip thời tiết trên Trang chủ để mở `/weather-detail`. Âm lịch luôn có thuật toán offline dự phòng.

## EVNSPC — không scrape trực tiếp từ app/trình duyệt

Cổng CSKH EVNSPC dùng HTML, CORS và cơ chế bảo mật/xác thực. App **không** gọi thẳng trang này từ trình duyệt hoặc WebView để lấy JSON lịch cúp.

Repo đã kèm proxy local tại `server/evnspc-proxy` (cache TTL 45 phút):

```bash
node server/evnspc-proxy/index.mjs
node server/evnspc-proxy/test-tinh-bien.mjs
```

Đặt `EXPO_PUBLIC_EVNSPC_PROXY_URL=http://127.0.0.1:8787` rồi khởi động lại Metro. Endpoint:

- `GET {EXPO_PUBLIC_EVNSPC_PROXY_URL}/companies`
- `GET {EXPO_PUBLIC_EVNSPC_PROXY_URL}/units?companyId=&company=`
- `GET {EXPO_PUBLIC_EVNSPC_PROXY_URL}/outages?companyId=&unitId=&company=&unit=&from=&to=`
- `GET {EXPO_PUBLIC_EVNSPC_PROXY_URL}/customer?code=` (tuỳ chọn; mã khách hàng thường cần xác thực chính chủ)

Tra cứu theo **Mã khách hàng** trên cổng CSKH có thể yêu cầu liên hệ Điện lực hoặc đăng nhập chính chủ. App chỉ lưu mã, hướng dẫn mở cổng, và dùng cache nếu backend đã đồng bộ được.

Khi `EXPO_PUBLIC_EVNSPC_PROXY_URL` trống, Trang chủ hiện **Chưa cấu hình proxy / Fallback mẫu**. Khi proxy đã cấu hình mà lỗi, app báo lỗi thật, không thay bằng dữ liệu mẫu.

## Kiểm tra chất lượng

```bash
npx @expo/agent-cli typecheck
npx @expo/agent-cli lint
```
