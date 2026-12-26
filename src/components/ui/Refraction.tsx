"use client";

import { useEffect, useId, useRef } from "react";

const BEZEL = 18;
const STRENGTH = 44;

/** Neutral grey everywhere except the bezel, where red and green push the backdrop inward like a lens. */
function lensMap(w: number, h: number, radius: number): string {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";
  const img = ctx.createImageData(w, h);
  const r = Math.min(radius, w / 2, h / 2);
  const bezel = Math.min(BEZEL, h / 2);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const px = x + 0.5 - w / 2;
      const py = y + 0.5 - h / 2;
      const qx = Math.abs(px) - (w / 2 - r);
      const qy = Math.abs(py) - (h / 2 - r);
      const corner = Math.hypot(Math.max(qx, 0), Math.max(qy, 0));
      const depth = r - corner - Math.min(Math.max(qx, qy), 0);
      let nx = 0;
      let ny = 0;
      if (corner > 0) {
        nx = (Math.max(qx, 0) / corner) * Math.sign(px);
        ny = (Math.max(qy, 0) / corner) * Math.sign(py);
      } else if (qx > qy) nx = Math.sign(px);
      else ny = Math.sign(py);
      const t = Math.min(Math.max(depth / bezel, 0), 1);
      const bend = 1 - Math.sqrt(1 - (1 - t) ** 2);
      const i = (y * w + x) * 4;
      img.data[i] = 128 - nx * bend * 127;
      img.data[i + 1] = 128 - ny * bend * 127;
      img.data[i + 2] = 128;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas.toDataURL();
}

/**
 * Bends the page behind the parent element at its rim, like Apple's Liquid Glass.
 * Only Chromium accepts an SVG filter in backdrop-filter. Other browsers keep the CSS blur.
 */
export function Refraction() {
  const id = `lens-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const svg = svgRef.current;
    const host = svg?.parentElement;
    if (!svg || !host || !("userAgentData" in navigator)) return;
    const reduced = window.matchMedia("(prefers-reduced-transparency: reduce), (prefers-contrast: more)");
    let timer = 0;

    const draw = () => {
      const w = host.offsetWidth;
      const h = host.offsetHeight;
      if (reduced.matches || !w || !h) {
        host.style.backdropFilter = "";
        return;
      }
      const image = svg.querySelector("feImage");
      image?.setAttribute("href", lensMap(w, h, parseFloat(getComputedStyle(host).borderTopLeftRadius) || 0));
      for (const el of [svg.querySelector("filter"), image]) {
        el?.setAttribute("width", String(w));
        el?.setAttribute("height", String(h));
      }
      host.style.backdropFilter = `url(#${id}) saturate(1.7)`;
    };
    const observer = new ResizeObserver(() => {
      window.clearTimeout(timer);
      timer = window.setTimeout(draw, 60);
    });
    observer.observe(host);
    reduced.addEventListener("change", draw);
    return () => {
      window.clearTimeout(timer);
      observer.disconnect();
      reduced.removeEventListener("change", draw);
      host.style.backdropFilter = "";
    };
  }, [id]);

  return (
    <svg ref={svgRef} aria-hidden="true" className="pointer-events-none absolute h-0 w-0">
      <filter id={id} x="0" y="0" width="1" height="1" filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
        <feGaussianBlur in="SourceGraphic" stdDeviation="5" result="soft" />
        <feImage x="0" y="0" width="1" height="1" preserveAspectRatio="none" result="map" />
        <feDisplacementMap in="soft" in2="map" scale={STRENGTH} xChannelSelector="R" yChannelSelector="G" />
      </filter>
    </svg>
  );
}
