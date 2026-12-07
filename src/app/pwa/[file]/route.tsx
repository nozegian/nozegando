import { ImageResponse } from "next/og";

/**
 * App icons, drawn at build time: /pwa/icon-192.png, /pwa/icon-512.png,
 * /pwa/apple-180.png (iPhone Home Screen) and /pwa/badge-96.png (Android status bar).
 */
const FILES = {
  "icon-192.png": { size: 192, badge: false },
  "icon-512.png": { size: 512, badge: false },
  "apple-180.png": { size: 180, badge: false },
  "badge-96.png": { size: 96, badge: true },
} as const;

export function generateStaticParams() {
  return Object.keys(FILES).map((file) => ({ file }));
}

export async function GET(_request: Request, { params }: RouteContext<"/pwa/[file]">) {
  const { file } = await params;
  const spec = FILES[file as keyof typeof FILES];
  if (!spec) return new Response("Not found", { status: 404 });
  const { size, badge } = spec;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          // The badge is a white shape on transparent: Android tints it.
          background: badge ? "transparent" : "#0b0a10",
          color: badge ? "#ffffff" : "#c9a2ff",
          fontSize: size * 0.62,
          fontWeight: 700,
        }}
      >
        N
      </div>
    ),
    { width: size, height: size, headers: { "Cache-Control": "public, max-age=86400, immutable" } },
  );
}
