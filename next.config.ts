import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // Recipe photos go through server actions (default limit is 1 MB)
    serverActions: { bodySizeLimit: "6mb" },
    // Pages you've just visited are kept in the browser for 30 s, so going back to one shows
    // it at once instead of loading it again. It is then refreshed quietly in the background
    // (app/components/loading/Revalidate.tsx), and any change you save clears the kept copies
    // (revalidatePath), so nothing stale stays on screen.
    staleTimes: { dynamic: 30 },
  },
};

export default nextConfig;
