"use client";

import { useEffect, useRef, useState, useCallback } from "react";

/**
 * useAzureMap — Azure Maps with Drawing Tools
 *
 * Props:
 * - azureMapsKey: string — Azure Maps subscription key
 * - onPolygonChange: (coords: [lon,lat][] | null) => void
 */
export default function useAzureMap({ azureMapsKey, onPolygonChange }) {
  const mapRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const drawingManagerRef = useRef(null);
  const onPolygonChangeRef = useRef(onPolygonChange);
  const [mapReady, setMapReady] = useState(false);
  const [isDrawing, setIsDrawing] = useState(false);
  const [sdkLoaded, setSdkLoaded] = useState(false);

  // Keep callback ref updated
  useEffect(() => {
    onPolygonChangeRef.current = onPolygonChange;
  }, [onPolygonChange]);

  // Load Azure Maps SDK from CDN
  useEffect(() => {
    if (typeof window === "undefined") return;

    // Check if already loaded
    if (window.atlas && window.atlas.drawing) {
      setSdkLoaded(true);
      return;
    }

    // Load CSS
    const link1 = document.createElement("link");
    link1.rel = "stylesheet";
    link1.href =
      "https://atlas.microsoft.com/sdk/javascript/mapcontrol/3/atlas.min.css";
    link1.type = "text/css";
    document.head.appendChild(link1);

    const link2 = document.createElement("link");
    link2.rel = "stylesheet";
    link2.href =
      "https://atlas.microsoft.com/sdk/javascript/drawing/1/atlas-drawing.min.css";
    link2.type = "text/css";
    document.head.appendChild(link2);

    // Load map control JS
    const script1 = document.createElement("script");
    script1.src =
      "https://atlas.microsoft.com/sdk/javascript/mapcontrol/3/atlas.min.js";
    script1.async = true;
    script1.onload = () => {
      // Then load drawing tools JS
      const script2 = document.createElement("script");
      script2.src =
        "https://atlas.microsoft.com/sdk/javascript/drawing/1/atlas-drawing.min.js";
      script2.async = true;
      script2.onload = () => {
        setSdkLoaded(true);
      };
      script2.onerror = (e) => {
        console.error("Failed to load Azure Maps Drawing Tools:", e);
      };
      document.head.appendChild(script2);
    };
    script1.onerror = (e) => {
      console.error("Failed to load Azure Maps SDK:", e);
    };
    document.head.appendChild(script1);
  }, []);

  // Initialize map when SDK loaded AND key is available
  useEffect(() => {
    if (!sdkLoaded || !azureMapsKey || !mapRef.current) return;
    if (mapInstanceRef.current) return; // already initialized

    const atlas = window.atlas;
    if (!atlas) return;

    try {
      const map = new atlas.Map(mapRef.current, {
        authOptions: {
          authType: "subscriptionKey",
          subscriptionKey: azureMapsKey,
        },
        center: [105.8342, 21.0278], // Hà Nội
        zoom: 12,
        style: "satellite_road_labels",
        language: "vi-VN",
        showFeedbackLink: false,
        showLogo: false,
      });

      map.events.add("ready", () => {
        mapInstanceRef.current = map;

        // Add zoom control
        map.controls.add(
          new atlas.control.ZoomControl(),
          { position: "bottom-right" }
        );

        // Initialize drawing manager (no toolbar — we use our own sidebar buttons)
        const drawingManager = new atlas.drawing.DrawingManager(map, {
          interactionType: "click",
        });

        // Drawing complete
        map.events.add("drawingcomplete", drawingManager, (shape) => {
          setIsDrawing(false);
          if (shape && shape.getType && shape.getType() === "Polygon") {
            const coords = shape.getCoordinates();
            if (coords && coords[0]) {
              onPolygonChangeRef.current?.(coords[0]);
            }
          }
        });

        // Drawing started
        map.events.add("drawingstarted", drawingManager, () => {
          setIsDrawing(true);
        });

        // Drawing changed (live update while editing)
        map.events.add("drawingchanged", drawingManager, (shape) => {
          if (shape && shape.getType && shape.getType() === "Polygon") {
            const coords = shape.getCoordinates();
            if (coords && coords[0] && coords[0].length >= 3) {
              onPolygonChangeRef.current?.(coords[0]);
            }
          }
        });

        drawingManagerRef.current = drawingManager;
        setMapReady(true);
      });
    } catch (err) {
      console.error("Error initializing Azure Map:", err);
    }

    return () => {
      if (mapInstanceRef.current) {
        try {
          mapInstanceRef.current.dispose();
        } catch (e) {
          // ignore disposal errors
        }
        mapInstanceRef.current = null;
        drawingManagerRef.current = null;
        setMapReady(false);
      }
    };
  }, [sdkLoaded, azureMapsKey]);

  // Fly to lat/long
  const flyTo = useCallback((lat, lon, zoom = 16) => {
    if (!mapInstanceRef.current) return;
    mapInstanceRef.current.setCamera({
      center: [lon, lat],
      zoom: zoom,
      type: "fly",
      duration: 1500,
    });
  }, []);

  // Start drawing polygon
  const startDrawPolygon = useCallback(() => {
    if (!drawingManagerRef.current || !window.atlas) return;
    try {
      drawingManagerRef.current.setOptions({
        mode: "draw-polygon",
      });
      setIsDrawing(true);
    } catch (e) {
      console.error("Error starting polygon draw:", e);
    }
  }, []);

  // Clear all drawings
  const clearDrawings = useCallback(() => {
    if (!drawingManagerRef.current) return;
    try {
      drawingManagerRef.current.setOptions({ mode: "idle" });
      const source = drawingManagerRef.current.getSource();
      if (source) source.clear();
      setIsDrawing(false);
      onPolygonChangeRef.current?.(null);
    } catch (e) {
      console.error("Error clearing drawings:", e);
    }
  }, []);

  // Erase geometry mode
  const deleteLastPoint = useCallback(() => {
    if (!drawingManagerRef.current) return;
    try {
      drawingManagerRef.current.setOptions({ mode: "erase-geometry" });
    } catch (e) {
      console.error("Error in erase mode:", e);
    }
  }, []);

  // Stop drawing
  const stopDrawing = useCallback(() => {
    if (!drawingManagerRef.current) return;
    try {
      drawingManagerRef.current.setOptions({ mode: "idle" });
      setIsDrawing(false);
    } catch (e) {
      console.error("Error stopping draw:", e);
    }
  }, []);

  return {
    mapRef,
    mapReady,
    isDrawing,
    flyTo,
    startDrawPolygon,
    clearDrawings,
    deleteLastPoint,
    stopDrawing,
  };
}
