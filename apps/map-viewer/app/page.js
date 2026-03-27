"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import dynamic from "next/dynamic";

// Dynamic import to avoid SSR issues with Leaflet
const MapComponent = dynamic(() => import("./components/MapComponent"), {
  ssr: false,
  loading: () => (
    <div className="loading-container">
      <div className="spinner" />
      <span>Đang tải bản đồ...</span>
    </div>
  ),
});

export default function MapViewerPage() {
  const [areas, setAreas] = useState([]);
  const [activeArea, setActiveArea] = useState(null);
  const [showOverlay, setShowOverlay] = useState(true);
  const [geoserverOnline, setGeoserverOnline] = useState(null);
  const [loading, setLoading] = useState(true);
  const mapRef = useRef(null);

  // Load saved areas from metadata
  useEffect(() => {
    fetch("/api/areas")
      .then((r) => r.json())
      .then((d) => {
        setAreas(d.areas || []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  // Check GeoServer status via server-side proxy (avoids CORS)
  useEffect(() => {
    const checkGeoServer = () => {
      fetch("/api/geoserver-status")
        .then((r) => r.json())
        .then((d) => setGeoserverOnline(d.online === true))
        .catch(() => setGeoserverOnline(false));
    };
    checkGeoServer();
    const interval = setInterval(checkGeoServer, 30000);
    return () => clearInterval(interval);
  }, []);

  const handleAreaClick = useCallback(
    (area) => {
      setActiveArea((prev) => (prev?.name === area.name ? null : area));
      if (area.center && mapRef.current) {
        mapRef.current.flyTo(area.center[1], area.center[0], 17);
      }
    },
    []
  );

  const formatDate = (dateStr) => {
    if (!dateStr) return "";
    return new Date(dateStr).toLocaleDateString("vi-VN", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  return (
    <div className="app-layout">
      {/* Sidebar */}
      <aside className="sidebar">
        <div className="sidebar-header">
          <h1>🗺️ Satellite Map Viewer</h1>
          <p>OpenStreetMap • GeoServer WMS Overlay</p>
        </div>

        <div className="sidebar-content">
          {/* GeoServer Status */}
          <div
            className={`geoserver-status ${geoserverOnline === null ? "offline" : geoserverOnline ? "online" : "offline"}`}
          >
            <span className="status-dot" />
            <span>
              GeoServer:{" "}
              {geoserverOnline === null
                ? "Đang kiểm tra..."
                : geoserverOnline
                  ? "Đang chạy"
                  : "Không kết nối"}
            </span>
          </div>

          {/* Areas Section */}
          <div className="section">
            <div className="section-title">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0118 0z" />
                <circle cx="12" cy="10" r="3" />
              </svg>
              KHU VỰC ĐÃ TẢI ({areas.length})
            </div>

            {loading ? (
              <div className="empty-state">
                <div className="spinner" style={{ margin: "0 auto 12px" }} />
                <p>Đang tải danh sách...</p>
              </div>
            ) : areas.length === 0 ? (
              <div className="empty-state">
                <div className="empty-state-icon">📡</div>
                <h3>Chưa có dữ liệu</h3>
                <p>
                  Sử dụng Tile Downloader để tải ảnh vệ tinh trước, sau đó quay
                  lại đây để xem.
                </p>
              </div>
            ) : (
              <div className="area-list">
                {areas.map((area) => (
                  <div
                    key={area.name + area.downloadedAt}
                    className={`area-item ${activeArea?.name === area.name ? "active" : ""}`}
                    onClick={() => handleAreaClick(area)}
                  >
                    <div className="area-icon">📍</div>
                    <div className="area-info">
                      <div className="area-name">{area.name}</div>
                      <div className="area-meta">
                        Z{area.zoomLevels?.join(",")}&nbsp;•&nbsp;
                        {area.totalTiles} tiles
                        {area.downloadedAt && (
                          <>
                            <br />
                            {formatDate(area.downloadedAt)}
                          </>
                        )}
                      </div>
                    </div>
                    <svg
                      className="area-arrow"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                    >
                      <path d="M9 18l6-6-6-6" />
                    </svg>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </aside>

      {/* Map */}
      <div className="map-wrapper">
        <MapComponent
          ref={mapRef}
          areas={areas}
          showOverlay={showOverlay}
          activeArea={activeArea}
        />

        {/* WMS Overlay Toggle */}
        <div className="overlay-toggle">
          <button
            className={`toggle-btn ${showOverlay ? "active" : ""}`}
            onClick={() => setShowOverlay((v) => !v)}
            title="Bật/tắt lớp ảnh vệ tinh từ GeoServer"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
              <line x1="3" y1="9" x2="21" y2="9" />
              <line x1="9" y1="21" x2="9" y2="9" />
            </svg>
            {showOverlay ? "Satellite ON" : "Satellite OFF"}
          </button>
        </div>

        {/* Status Bar */}
        <div className="status-bar">
          {areas.length > 0 && (
            <span className="status-badge success">
              <span className="status-dot" />
              {areas.length} khu vực
            </span>
          )}
          {activeArea && (
            <span className="status-badge info">
              <span className="status-dot" />
              {activeArea.name}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
