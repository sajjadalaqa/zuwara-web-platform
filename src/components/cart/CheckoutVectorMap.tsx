"use client";

import { useEffect, useEffectEvent, useRef } from "react";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";

type Point = { lat: number; long: number };

type Props = {
  token: string;
  locale: string;
  center: Point;
  zoom: number;
  pin: Point | null;
  disabled: boolean;
  label: string;
  className: string;
  onPick: (point: Point) => void;
  onError: () => void;
};

export default function CheckoutVectorMap({
  token, locale, center, zoom, pin, disabled, label, className, onPick, onError,
}: Props) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<mapboxgl.Map | null>(null);
  const marker = useRef<mapboxgl.Marker | null>(null);
  const language = locale === "ar" ? "ar" : "en";
  const initialView = useEffectEvent(() => ({ center: [center.long, center.lat] as [number, number], zoom, language }));
  const reportError = useEffectEvent(onError);
  const pick = useEffectEvent((coordinates: mapboxgl.LngLat) => {
    if (!disabled) {
      const point = coordinates.wrap();
      onPick({ lat: point.lat, long: point.lng });
    }
  });

  useEffect(() => {
    if (!container.current) return;
    let instance: mapboxgl.Map;
    try {
      instance = new mapboxgl.Map({
        container: container.current,
        accessToken: token,
        style: "mapbox://styles/mapbox/streets-v12",
        ...initialView(),
        minZoom: 3,
        maxZoom: 18,
        interactive: true,
        dragPan: false,
        dragRotate: false,
        touchZoomRotate: false,
        scrollZoom: false,
        doubleClickZoom: false,
        boxZoom: false,
        keyboard: false,
      });
    } catch {
      reportError();
      return;
    }
    map.current = instance;
    instance.getCanvas().style.cursor = "pointer";
    instance.getCanvas().tabIndex = -1;
    instance.on("click", event => pick(event.lngLat));
    instance.on("error", event => {
      if (!instance.isStyleLoaded() && [401, 403, 404].includes(
        (event.error as { status?: number } | undefined)?.status ?? 0,
      )) reportError();
    });
    const timeout = window.setTimeout(() => {
      if (!instance.isStyleLoaded()) reportError();
    }, 15000);
    instance.once("style.load", () => window.clearTimeout(timeout));
    return () => {
      window.clearTimeout(timeout);
      marker.current?.remove();
      marker.current = null;
      instance.remove();
      map.current = null;
    };
  }, [token]);

  useEffect(() => {
    map.current?.setLanguage(language);
  }, [language, token]);

  useEffect(() => {
    map.current?.jumpTo({ center: [center.long, center.lat], zoom });
  }, [center.lat, center.long, zoom, token]);

  useEffect(() => {
    if (!pin || !map.current) {
      marker.current?.remove();
      marker.current = null;
      return;
    }
    if (marker.current) {
      marker.current.setLngLat([pin.long, pin.lat]);
    } else {
      marker.current = new mapboxgl.Marker({ color: "#7736a1", anchor: "bottom" })
        .setLngLat([pin.long, pin.lat])
        .addTo(map.current);
      marker.current.getElement().style.pointerEvents = "none";
    }
  }, [pin, token]);

  return (
    <div
      ref={container}
      className={className}
      role="group"
      aria-label={label}
      dir="ltr"
      tabIndex={disabled ? -1 : 0}
      onKeyDown={event => {
        if (disabled || event.target !== event.currentTarget || !["Enter", " "].includes(event.key)) return;
        event.preventDefault();
        onPick(center);
      }}
    />
  );
}
