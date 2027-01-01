import { readableOn } from "@pogocart/core/theme";
import { ImageResponse } from "next/og";
import { config } from "@/store-config";

export const size = { width: 64, height: 64 };
export const contentType = "image/png";

export default function Icon() {
  const { primary } = config.brand;
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: primary, color: readableOn(primary), borderRadius: 16, fontSize: 42, fontWeight: 800 }}>{config.store.name[0]?.toUpperCase()}</div>, size);
}
