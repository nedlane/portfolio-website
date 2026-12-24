// Everything the pages load comes from this site, apart from Google's reCAPTCHA on the contact page.
// The hash is the small inline script from next-themes that sets light or dark before the first paint.
// It changes if next-themes or the default theme does, and browsers print the new one in the console.
const THEME_SCRIPT = "'sha256-ajLvBa5Ur+hqZI0uwiHWuQhxljkv0lQHhfrIecjsJQo='";
const RECAPTCHA = "https://www.google.com/recaptcha/ https://www.gstatic.com/recaptcha/";
const development = process.env.NODE_ENV === "development";
// Vercel adds its comment toolbar to preview builds.
const preview = process.env.VERCEL_ENV === "preview" ? " https://vercel.live" : "";

const policy = [
  "default-src 'self'",
  `script-src 'self' ${development ? "'unsafe-inline' 'unsafe-eval'" : THEME_SCRIPT} ${RECAPTCHA}${preview}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://www.gstatic.com/recaptcha/",
  "font-src 'self'",
  `connect-src 'self' https://www.google.com/recaptcha/${development ? " ws:" : ""}${preview}`,
  `frame-src https://www.google.com/recaptcha/ https://recaptcha.google.com/recaptcha/${preview}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

module.exports = {
  poweredByHeader: false,
  async headers() {
    // The font's name carries a version, so browsers can keep it for good.
    return [{ source: "/fonts/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] }, { source: "/(track|car)/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }] }, { source: "/:path*", headers: [
      { key: "Content-Security-Policy", value: policy },
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "X-Frame-Options", value: "DENY" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
      { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
    ] }];
  },
};
