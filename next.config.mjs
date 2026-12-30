/** @type {import('next').NextConfig} */
export default {
  poweredByHeader: false,
  // The guessing game lived on this domain before it moved to .games. Its old links still go there.
  async redirects() {
    const game = "https://www.pricerealestateright.games";
    return ["/games", "/games/:path*", "/leaderboards", "/how-it-works", "/pro-hub", "/realtor-hub", "/admin", "/admin/:path*", "/unsubscribe",
      "/api/unsubscribe", "/api/files/:path*", "/api/twilio/:path*", "/api/sister-sites/:path*"]
      .map((source) => ({ source, destination: game + source, permanent: false }));
  },
  async headers() {
    return [{
      source: "/(.*)",
      headers: [
        { key: "X-Frame-Options", value: "SAMEORIGIN" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        // Map tiles need the site's origin as referrer, so don't tighten this to "no-referrer".
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
      ],
    }];
  },
};
