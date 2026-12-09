import { defineCloudflareConfig } from "@opennextjs/cloudflare"
import staticAssetsIncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/static-assets-incremental-cache"

// The pages are prerendered at build time and the donation data comes from the API routes,
// so a read-only cache served from Workers static assets is enough (no R2, KV or queue needed).
export default defineCloudflareConfig({
  incrementalCache: staticAssetsIncrementalCache,
})
