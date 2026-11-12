import type { NextConfig } from "next";

const config: NextConfig = {
  async redirects() {
    return [{ source: "/timetable/:path*", destination: "/prayer#prayer-timetable", permanent: true }];
  },
};
export default config;
