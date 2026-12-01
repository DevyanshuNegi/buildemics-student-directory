import { ImageResponse } from "next/og";
import { getPublicProfile } from "@/lib/public";
import { initials } from "@/components/ProfileCard";

export const alt = "Buildemics student profile";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const dynamic = "force-dynamic";

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const p = await getPublicProfile(slug);
  const name = p?.name ?? "Buildemics Student";
  const headline = p?.headline ?? "";
  const meta = p ? [p.grade, p.school].filter(Boolean).join(" · ") : "";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 72,
          background: "linear-gradient(135deg, #2F1AA3 0%, #5C1FD0 100%)",
          color: "white",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", fontSize: 30, color: "#BA8CEE", fontWeight: 700 }}>
          Buildemics Student Directory
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div
            style={{
              display: "flex",
              width: 120,
              height: 120,
              borderRadius: 32,
              alignItems: "center",
              justifyContent: "center",
              fontSize: 52,
              fontWeight: 800,
              background: "linear-gradient(135deg, #BA8CEE, #5C1FD0)",
              border: "3px solid rgba(255,255,255,0.35)",
              marginBottom: 32,
            }}
          >
            {initials(name)}
          </div>
          <div style={{ fontSize: 76, fontWeight: 800, lineHeight: 1.05 }}>{name}</div>
          {headline && <div style={{ fontSize: 34, marginTop: 20, color: "rgba(255,255,255,0.85)" }}>{headline}</div>}
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 28, color: "rgba(255,255,255,0.75)" }}>
          <div>{meta}</div>
          {p?.isResearcher && <div style={{ color: "#BA8CEE", fontWeight: 700 }}>★ Buildemics Researcher</div>}
        </div>
      </div>
    ),
    size,
  );
}
