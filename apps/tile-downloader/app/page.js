"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import useAzureMap from "./components/useAzureMap";
import DownloadPanel from "./components/DownloadPanel";

export default function HomePage() {
  const [azureMapsKey, setAzureMapsKey] = useState("");
  const [keyLoading, setKeyLoading] = useState(true);
  const [polygonCoords, setPolygonCoords] = useState(null);
  const [savedAreas, setSavedAreas] = useState([]);
  const [searchLat, setSearchLat] = useState("");
  const [searchLon, setSearchLon] = useState("");

  // Load API key from server
  useEffect(() => {
    fetch("/api/config")
      .then((r) => r.json())
      .then((d) => {
        setAzureMapsKey(d.azureMapsKey || "");
        setKeyLoading(false);
      })
      .catch(() => setKeyLoading(false));
  }, []);

  // Load saved areas
  useEffect(() => {
    fetch("/api/metadata")
      .then((r) => r.json())
      .then((d) => setSavedAreas(d.areas || []))
      .catch(() => {});
  }, []);

  const handlePolygonChange = useCallback((coords) => {
    setPolygonCoords(coords);
  }, []);

  const {
    mapRef,
    mapReady,
    isDrawing,
    flyTo,
    startDrawPolygon,
    clearDrawings,
    deleteLastPoint,
    stopDrawing,
  } = useAzureMap({
    azureMapsKey,
    onPolygonChange: handlePolygonChange,
  });

  const handleSearch = useCallback(
    (e) => {
      e.preventDefault();
      const lat = parseFloat(searchLat);
      const lon = parseFloat(searchLon);
      if (!isNaN(lat) && !isNaN(lon)) {
        flyTo(lat, lon);
      }
    },
    [searchLat, searchLon, flyTo]
  );

  const handleDownloadComplete = useCallback((metadata) => {
    setSavedAreas((prev) => [metadata, ...prev]);
  }, []);

  const handleAreaClick = useCallback(
    (area) => {
      if (area.center) {
        flyTo(area.center[1], area.center[0], 16);
      }
    },
    [flyTo]
  );

  // Key not configured
  if (!keyLoading && !azureMapsKey) {
    return (
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          height: "100vh",
          padding: "40px",
        }}
      >
        <div
          style={{
            background: "var(--bg-secondary)",
            border: "1px solid var(--border-color)",
            borderRadius: "var(--radius-lg)",
            padding: "40px",
            maxWidth: "500px",
            textAlign: "center",
          }}
        >
          <h2 style={{ marginBottom: 12, color: "var(--accent)" }}>
            🔑 Cấu hình API Key
          </h2>
          <p style={{ color: "var(--text-secondary)", marginBottom: 20, fontSize: 14 }}>
            Để sử dụng bản đồ Azure Maps, bạn cần thêm API Key vào file{" "}
            <code
              style={{
                background: "var(--bg-tertiary)",
                padding: "2px 6px",
                borderRadius: 4,
              }}
            >
              .env.local
            </code>
          </p>
          <pre
            style={{
              background: "var(--bg-primary)",
              padding: 16,
              borderRadius: 8,
              textAlign: "left",
              fontSize: 13,
              fontFamily: "var(--font-mono)",
              color: "var(--success)",
            }}
          >
            AZURE_MAPS_KEY=your_key_here
          </pre>
          <p
            style={{
              color: "var(--text-muted)",
              marginTop: 16,
              fontSize: 12,
            }}
          >
            Sau đó khởi động lại dev server: <code>npm run dev</code>
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="app-layout">
      {/* Sidebar */}
      <aside className="sidebar">
        <div className="sidebar-header">
          <h1>🛰 Satellite Tile Downloader</h1>
          <p>Azure Maps • Tải ảnh vệ tinh theo khu vực</p>
        </div>

        <div className="sidebar-content">
          {/* Search Section */}
          <div className="section">
            <div className="section-title">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <circle cx="11" cy="11" r="8" />
                <path d="M21 21l-4.35-4.35" />
              </svg>
              TÌM VỊ TRÍ
            </div>
            <form onSubmit={handleSearch} className="search-group">
              <input
                type="text"
                className="input-field"
                placeholder="Lat"
                value={searchLat}
                onChange={(e) => setSearchLat(e.target.value)}
                style={{ width: "40%" }}
              />
              <input
                type="text"
                className="input-field"
                placeholder="Long"
                value={searchLon}
                onChange={(e) => setSearchLon(e.target.value)}
                style={{ width: "40%" }}
              />
              <button type="submit" className="btn btn-primary btn-icon" title="Đi tới">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <path d="M5 12h14M12 5l7 7-7 7" />
                </svg>
              </button>
            </form>
          </div>

          {/* Drawing Tools Section */}
          <div className="section">
            <div className="section-title">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path d="M12 19l7-7 3 3-7 7-3-3z" />
                <path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z" />
                <path d="M2 2l7.586 7.586" />
                <circle cx="11" cy="11" r="2" />
              </svg>
              VẼ KHU VỰC
            </div>
            <div className="draw-tools">
              <button
                className="btn btn-primary"
                onClick={startDrawPolygon}
                disabled={isDrawing}
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <path d="M12 20h9M16.5 3.5a2.121 2.121 0 113 3L7 19l-4 1 1-4L16.5 3.5z" />
                </svg>
                Vẽ Polygon
              </button>
              <button
                className="btn btn-secondary"
                onClick={deleteLastPoint}
                disabled={!isDrawing && !polygonCoords}
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <path d="M21 4H8l-7 8 7 8h13a2 2 0 002-2V6a2 2 0 00-2-2z" />
                  <line x1="18" y1="9" x2="12" y2="15" />
                  <line x1="12" y1="9" x2="18" y2="15" />
                </svg>
                Xoá
              </button>
              <button
                className="btn btn-danger"
                onClick={clearDrawings}
                disabled={!polygonCoords && !isDrawing}
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <polyline points="3 6 5 6 21 6" />
                  <path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6" />
                  <path d="M10 11v6M14 11v6" />
                </svg>
                Xoá hết
              </button>
            </div>

            {/* Polygon coordinates */}
            {polygonCoords && (
              <div className="polygon-info">
                <div className="info-row">
                  <span className="info-label">Trạng thái</span>
                  <span className="status-badge success">
                    <span className="status-dot" /> Đã chọn khu vực
                  </span>
                </div>
                <div className="section-title" style={{ marginTop: 8 }}>
                  TOẠ ĐỘ CÁC ĐỈNH
                </div>
                <div className="coord-list">
                  {polygonCoords.map((coord, i) => (
                    <div key={i}>
                      [{i}] {coord[1].toFixed(6)}, {coord[0].toFixed(6)}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Download Panel */}
          <DownloadPanel
            polygonCoords={polygonCoords}
            onDownloadComplete={handleDownloadComplete}
          />

          {/* Saved Areas */}
          {savedAreas.length > 0 && (
            <div className="section">
              <div className="section-title">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <path d="M19 21l-7-5-7 5V5a2 2 0 012-2h10a2 2 0 012 2z" />
                </svg>
                KHU VỰC ĐÃ LƯU ({savedAreas.length})
              </div>
              <div className="saved-list">
                {savedAreas.map((area, i) => (
                  <div
                    key={i}
                    className="saved-item"
                    onClick={() => handleAreaClick(area)}
                  >
                    <div className="saved-item-name">📍 {area.name}</div>
                    <div className="saved-item-meta">
                      {area.zoomLevels?.join(", ")} •{" "}
                      {area.totalTiles} tiles •{" "}
                      {area.downloadedAt
                        ? new Date(area.downloadedAt).toLocaleDateString("vi-VN")
                        : ""}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </aside>

      {/* Map */}
      <div className="map-wrapper">
        {keyLoading ? (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              height: "100%",
              color: "var(--text-muted)",
            }}
          >
            Đang tải bản đồ...
          </div>
        ) : (
          <div ref={mapRef} className="azure-map" style={{ width: "100%", height: "100%" }} />
        )}
      </div>
    </div>
  );
}
