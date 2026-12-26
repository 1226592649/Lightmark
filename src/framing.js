// A crop is relative to the overflow, never tied to the preview's pixel dimensions.
// 1.0 projects only stored horizontal focus. Preserve their position on both devices.
function framingFor(item, device, fallback = 50) {
  const raw = item?.framing?.[device]
  const clamp = (n, hi, defaultValue, lo = 0) =>
    Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : defaultValue
  return {
    x: clamp(raw?.x, 100, clamp(fallback, 100, 50)),
    y: clamp(raw?.y, 100, 50),
    zoom: clamp(raw?.zoom, 2, 1, 1),
  }
}
