"use client";

import { useState, useCallback } from "react";
import {
  calculatePolygonArea,
  formatArea,
  estimateTileCount,
  getTilesInPolygon,
} from "../lib/tileUtils";

const ZOOM_LEVELS = [16, 17, 18, 19];

/**
 * DownloadPanel — UI for selecting zoom levels and downloading satellite tiles
 */
export default function DownloadPanel({ polygonCoords, onDownloadComplete }) {
  const [selectedZooms, setSelectedZooms] = useState([17]);
  const [areaName, setAreaName] = useState("");
  const [downloading, setDownloading] = useState(false);
  const [progress, setProgress] = useState({ current: 0, total: 0, percent: 0 });
  const [error, setError] = useState(null);

  const toggleZoom = useCallback((z) => {
    setSelectedZooms((prev) =>
      prev.includes(z) ? prev.filter((x) => x !== z) : [...prev, z].sort()
    );
  }, []);

  const tileCount = polygonCoords
    ? estimateTileCount(polygonCoords, selectedZooms)
    : 0;

  const startDownload = useCallback(async () => {
    if (!polygonCoords || selectedZooms.length === 0) return;

    const name = areaName.trim() || `area_${Date.now()}`;
    setDownloading(true);
    setError(null);
    setProgress({ current: 0, total: tileCount, percent: 0 });

    try {
      const response = await fetch("/api/tiles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          polygon: polygonCoords,
          zoomLevels: selectedZooms,
          name: name,
        }),
      });

      if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.error || "Download failed");
      }

      // Stream progress from response
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        for (const line of lines) {
          if (line.startsWith("data:")) {
            try {
              const data = JSON.parse(line.slice(5));
              if (data.type === "progress") {
                setProgress({
                  current: data.current,
                  total: data.total,
                  percent: Math.round((data.current / data.total) * 100),
                });
              } else if (data.type === "complete") {
                setProgress({ current: data.total, total: data.total, percent: 100 });
                onDownloadComplete?.(data.metadata);
              } else if (data.type === "error") {
                setError(data.message);
              }
            } catch (e) {
              // skip invalid JSON
            }
          }
        }
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setDownloading(false);
    }
  }, [polygonCoords, selectedZooms, areaName, tileCount, onDownloadComplete]);

  if (!polygonCoords) {
    return (
      <div className="section">
        <div className="section-title">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M7 10l5 5 5-5M12 15V3" />
          </svg>
          TẢI ẢNH VỆ TINH
        </div>
        <div className="empty-state">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
            <path d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 01.553-.894L9 2m0 18l6-3m-6 3V2m6 15l5.447 2.724A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 2" />
          </svg>
          <p>Vẽ polygon trên bản đồ để bắt đầu</p>
        </div>
      </div>
    );
  }

  const area = calculatePolygonArea(polygonCoords);

  return (
    <div className="section">
      <div className="section-title">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M7 10l5 5 5-5M12 15V3" />
        </svg>
        TẢI ẢNH VỆ TINH
      </div>

      {/* Area info */}
      <div className="polygon-info" style={{ marginBottom: 12 }}>
        <div className="info-row">
          <span className="info-label">Diện tích</span>
          <span className="info-value">{formatArea(area)}</span>
        </div>
        <div className="info-row">
          <span className="info-label">Số đỉnh</span>
          <span className="info-value">{polygonCoords.length}</span>
        </div>
      </div>

      {/* Name input */}
      <div className="name-input-group">
        <input
          type="text"
          className="input-field"
          placeholder="Tên khu vực..."
          value={areaName}
          onChange={(e) => setAreaName(e.target.value)}
          disabled={downloading}
        />
      </div>

      {/* Zoom level selector */}
      <div className="section-title" style={{ marginTop: 4 }}>ZOOM LEVELS</div>
      <div className="zoom-selector">
        {ZOOM_LEVELS.map((z) => (
          <button
            key={z}
            className={`zoom-chip ${selectedZooms.includes(z) ? "active" : ""}`}
            onClick={() => toggleZoom(z)}
            disabled={downloading}
          >
            Z{z}
          </button>
        ))}
      </div>

      {/* Tile estimate */}
      <div className="tile-estimate">
        Ước tính: <strong>{tileCount.toLocaleString()}</strong> tiles
        {selectedZooms.length > 0 &&
          ` (zoom ${selectedZooms.join(", ")})`}
      </div>

      {/* Download button */}
      <button
        className="btn btn-primary"
        style={{ width: "100%" }}
        onClick={startDownload}
        disabled={downloading || selectedZooms.length === 0}
      >
        {downloading ? (
          <>
            <span className="status-dot" /> Đang tải...
          </>
        ) : (
          <>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M7 10l5 5 5-5M12 15V3" />
            </svg>
            Tải {tileCount.toLocaleString()} tiles
          </>
        )}
      </button>

      {/* Progress */}
      {downloading && (
        <div className="progress-container">
          <div className="progress-bar-track">
            <div
              className="progress-bar-fill"
              style={{ width: `${progress.percent}%` }}
            />
          </div>
          <div className="progress-text">
            <span>
              {progress.current} / {progress.total}
            </span>
            <span>{progress.percent}%</span>
          </div>
        </div>
      )}

      {/* Error */}
      {error && (
        <div className="toast error" style={{ marginTop: 10, position: "static" }}>
          ⚠️ {error}
        </div>
      )}
    </div>
  );
}
