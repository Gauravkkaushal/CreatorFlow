import { defineCloudflareConfig } from "@opennextjs/cloudflare";

// shortcut: no incremental cache (ISR/data cache lives per-isolate), add the R2 cache if pages need persistent caching
export default defineCloudflareConfig({});
