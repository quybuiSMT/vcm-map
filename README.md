# vcm-map — Custom Satellite Map System

Hệ thống bản đồ vệ tinh tùy chỉnh gồm 3 thành phần:

## Cấu trúc dự án

```
vcm-map/
├── apps/
│   ├── tile-downloader/   # NV01: Next.js — Tải ảnh vệ tinh Bing Maps
│   └── map-viewer/        # NV03: Next.js — Xem bản đồ OSM + GeoServer overlay
├── docker/
│   └── geoserver/         # NV02: GeoServer Docker
├── data/
│   ├── geotiff/           # Dữ liệu ảnh vệ tinh GeoTIFF
│   └── metadata/          # Metadata GeoJSON
├── tasks.md               # Task list
└── raw-reqs.md            # Yêu cầu gốc
```

## Cách chạy

### Tile Downloader (NV01)
```bash
cd apps/tile-downloader
npm run dev
# → http://localhost:3000
```

### Map Viewer (NV03)
```bash
cd apps/map-viewer
npm run dev
# → http://localhost:3001
```

### GeoServer (NV02)
```bash
cd docker/geoserver
docker compose up -d
# → http://localhost:8080/geoserver
# Admin: admin / geoserver
```

## Cấu hình
Copy `.env.example` → `.env` và điền Bing Maps API Key.
