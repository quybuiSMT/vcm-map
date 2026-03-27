# Satellite Map Application — Task List

## Phân tích tính khả thi

### ✅ Nhiệm vụ 01: Bing Maps Satellite Tile Downloader (Next.js)
- **Hiển thị bản đồ Bing Maps**: Bing Maps V8 SDK hỗ trợ tốt, tuy nhiên **SDK đã deprecated** và sẽ ngừng hoàn toàn vào 30/06/2028. Nên cân nhắc dùng **Azure Maps SDK** (thay thế chính thức) — API key Bing Maps có thể dùng Azure Maps. → **Khả thi cao**
- **Search lat/long**: Đơn giản, chỉ cần `setView()` trên map. → **Khả thi**
- **Vẽ đa giác**: Bing Maps V8 có `DrawingTools` module hỗ trợ vẽ polygon tương tác. Azure Maps cũng có module tương tự. → **Khả thi**
- **Tải ảnh vệ tinh (zoom 16–21)**: Bing Maps REST API cung cấp tile ở zoom 1–21 (satellite). Cần tính toán các tile nằm trong polygon rồi download. Metadata lưu theo chuẩn **GeoTIFF** (sử dụng thư viện `geotiff.js` hoặc tương đương). → **Khả thi**, nhưng cần xử lý ghép tile và ghi metadata chuẩn.

> [!WARNING]
> **Bing Maps V8 SDK deprecated** — nên dùng Azure Maps SDK thay thế. API key Bing Maps vẫn dùng được.

> [!IMPORTANT]
> **Licenses**: Việc tải & lưu trữ tile ảnh vệ tinh cần tuân thủ điều khoản sử dụng Bing Maps/Azure Maps. Đây là công cụ dùng nội bộ/nghiên cứu.

### ✅ Nhiệm vụ 02: GeoServer (Docker)
- **GeoServer Docker image** chính thức có đầy đủ, dễ triển khai với `docker-compose`. → **Khả thi cao**
- **Load dữ liệu GeoTIFF** vào GeoServer và phục vụ qua **WMS/WMTS** — đây là tính năng lõi của GeoServer. → **Khả thi**
- **Tối ưu cho dữ liệu ít**: Cấu hình minimal, giới hạn memory. → **Khả thi**

### ✅ Nhiệm vụ 03: Web Viewer (Next.js + OSM + GeoServer overlay)
- **OpenStreetMap** hiển thị bằng **Leaflet** hoặc **OpenLayers** — miễn phí, dễ dùng. → **Khả thi**
- **Overlay WMS layer** từ GeoServer lên bản đồ OSM — tính năng có sẵn trong Leaflet/OpenLayers. → **Khả thi**
- **Button điều hướng** tới các vị trí đã lưu — đơn giản. → **Khả thi**

### Kết luận: **Dự án hoàn toàn khả thi**. Công nghệ đều có sẵn, thách thức chính nằm ở xử lý ghép tile thành GeoTIFF ở NV01.

---

## Task Groups

### Group A: Setup & Khởi tạo dự án ✅
- [x] A1. Khởi tạo monorepo với cấu trúc thư mục: `apps/tile-downloader`, `apps/map-viewer`, `docker/geoserver`
- [x] A2. Khởi tạo Next.js project cho `apps/tile-downloader`
- [x] A3. Khởi tạo Next.js project cho `apps/map-viewer`
- [x] A4. Tạo `docker-compose.yml` cho GeoServer

---

### Group B: Nhiệm vụ 01 — Tile Downloader (core) ✅
- [x] B1. Tích hợp bản đồ Azure Maps hiển thị ảnh vệ tinh
- [x] B2. Tạo box search nhập lat/long → fly to vị trí
- [x] B3. Tích hợp DrawingTools — vẽ polygon trên bản đồ
- [x] B4. Cho phép xoá điểm đơn lẻ và xoá toàn bộ polygon
- [x] B5. Hiển thị thông tin polygon đã vẽ (tọa độ, diện tích)

---

### Group C: Nhiệm vụ 01 — Tải & lưu ảnh vệ tinh ✅
- [x] C1. Tính toán danh sách tile (QuadKey) nằm trong polygon ở các zoom level 16→19
- [x] C2. Xây dựng API route tải tile từ Azure Maps REST API
- [x] C3. Lưu tiles dạng PNG theo zoom level + metadata JSON (GeoTIFF sẽ tạo ở Group D)
- [x] C4. Tạo UI chọn zoom level, tile estimate, nút download với progress bar
- [x] C5. Lưu metadata (GeoJSON) cho mỗi khu vực đã tải (tên, polygon, zoom, ngày tải)

---

### Group D: Nhiệm vụ 02 — GeoServer ✅
- [x] D1. Setup Docker Compose cho GeoServer (image `kartoza/geoserver`, CORS, GDAL container)
- [x] D2. Mount volume cho dữ liệu GeoTIFF
- [x] D3. Script tự động publish GeoTIFF lên GeoServer qua REST API
- [x] D4. Cấu hình WMS/WMTS workspace & layer (via `setup-all.sh`)
- [x] D5. Test endpoint WMS trả về tile đúng

---

### Group E: Nhiệm vụ 03 — Map Viewer ✅
- [x] E1. Tích hợp bản đồ OSM bằng Leaflet (dark theme)
- [x] E2. Overlay WMS layer từ GeoServer lên bản đồ OSM
- [x] E3. Tạo danh sách button vị trí (đọc từ metadata đã lưu ở NV01)
- [x] E4. Khi nhấn button → bản đồ fly to vị trí tương ứng
- [x] E5. Styling & polish UI

---

### Group F: Tích hợp & Hoàn thiện
- [ ] F1. Kết nối pipeline: Tile Downloader → GeoTIFF → GeoServer → Map Viewer
- [ ] F2. Test end-to-end toàn bộ flow
- [ ] F3. Viết README hướng dẫn sử dụng
- [ ] F4. Tối ưu performance (lazy loading, caching tile)
