"use client";

import { useEffect, useRef, useImperativeHandle, forwardRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

const GEOSERVER_WMS_URL = "http://localhost:8080/geoserver/satellite/wms";

const MapComponent = forwardRef(function MapComponent(
  { areas, showOverlay, activeArea },
  ref
) {
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const wmsLayersRef = useRef([]);
  const polygonLayersRef = useRef([]);

  // Expose flyTo method
  useImperativeHandle(ref, () => ({
    flyTo: (lat, lng, zoom = 17) => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.flyTo([lat, lng], zoom, {
          duration: 1.5,
          easeLinearity: 0.25,
        });
      }
    },
  }));

  // Initialize map
  useEffect(() => {
    if (mapInstanceRef.current || !mapContainerRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [21.0285, 105.8542], // Hanoi
      zoom: 13,
      zoomControl: true,
    });

    // OSM Standard (light) tile layer
    L.tileLayer(
      "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
      {
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        maxZoom: 19,
      }
    ).addTo(map);

    mapInstanceRef.current = map;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
    };
  }, []);

  // Draw polygon boundaries for areas
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !areas) return;

    // Clear existing polygon layers
    polygonLayersRef.current.forEach((layer) => map.removeLayer(layer));
    polygonLayersRef.current = [];

    areas.forEach((area) => {
      if (!area.polygon || area.polygon.length < 3) return;

      // Convert [lon, lat] → [lat, lon] for Leaflet
      const latLngs = area.polygon.map(([lon, lat]) => [lat, lon]);

      const polygon = L.polygon(latLngs, {
        color: activeArea?.name === area.name ? "#2563eb" : "#3b82f6",
        weight: activeArea?.name === area.name ? 3 : 2,
        opacity: 0.9,
        fillColor: "#3b82f6",
        fillOpacity: activeArea?.name === area.name ? 0.25 : 0.1,
        dashArray: activeArea?.name === area.name ? null : "6,4",
      }).addTo(map);

      polygon.bindTooltip(area.name, {
        permanent: false,
        direction: "center",
        className: "area-tooltip",
      });

      polygonLayersRef.current.push(polygon);
    });
  }, [areas, activeArea]);

  // Manage WMS overlay layers
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    // Clear existing WMS layers
    wmsLayersRef.current.forEach((layer) => map.removeLayer(layer));
    wmsLayersRef.current = [];

    if (!showOverlay || !areas || areas.length === 0) return;

    // Add WMS layer for each area and zoom level
    const areasToShow = activeArea ? [activeArea] : areas;

    areasToShow.forEach((area) => {
      if (!area.zoomLevels) return;

      area.zoomLevels.forEach((zoom) => {
        const layerName = `satellite:${area.name}_z${zoom}`;

        const wmsLayer = L.tileLayer.wms(GEOSERVER_WMS_URL, {
          layers: layerName,
          format: "image/png",
          transparent: true,
          opacity: 0.85,
          // Only render this layer exactly at its zoom level (or higher if it's the max available)
          minZoom: zoom,
          maxZoom: zoom === Math.max(...area.zoomLevels) ? 20 : zoom,
        });

        wmsLayer.addTo(map);
        wmsLayersRef.current.push(wmsLayer);
      });
    });
  }, [showOverlay, areas, activeArea]);

  return <div ref={mapContainerRef} style={{ width: "100%", height: "100%" }} />;
});

export default MapComponent;
