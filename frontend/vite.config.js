import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

// rollup-plugin-visualizer is optional (dev-only). When installed, run
// `ANALYZE=true npm run build` to emit dist/stats.html with the bundle treemap.
async function optionalVisualizer() {
  if (!process.env.ANALYZE) return null;
  try {
    const { visualizer } = await import('rollup-plugin-visualizer');
    return visualizer({ filename: 'dist/stats.html', gzipSize: true, brotliSize: true });
  } catch {
    console.warn('[vite] rollup-plugin-visualizer not installed — skipping bundle analysis.');
    return null;
  }
}

export default defineConfig(async () => ({
  plugins: [react(), await optionalVisualizer()].filter(Boolean),
  resolve: {
    alias: {
      '@': path.resolve(process.cwd(), 'src'),
    },
  },
  server: {
    port: 5273,
  },
  build: {
    minify: 'esbuild',
    sourcemap: false,
    target: 'es2018',
    cssCodeSplit: true,
    reportCompressedSize: true,
    chunkSizeWarningLimit: 700,
    rollupOptions: {
      output: {
        // Isolate heavy vendor libs into long-cached chunks. The 3D/chart/map
        // libs are also route-split (dashboard-only), so they never reach the
        // landing-page bundle; this just guarantees clean cache boundaries.
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined;
          // Order matters: pull lucide-react out BEFORE the react catch-all
          // (its path contains "react"), and keep the WHOLE react ecosystem —
          // react, react-dom, react-router(-dom), scheduler, @remix-run/router —
          // in one chunk so React initialises before anything calls
          // React.createContext (split caused a load-order crash).
          if (id.includes('lucide-react')) return 'vendor-icons';
          if (id.includes('framer-motion') || id.includes('motion-dom') || id.includes('motion-utils')) return 'vendor-motion';
          if (id.includes('recharts') || id.includes('d3-') || id.includes('victory') || id.includes('decimal.js')) return 'vendor-charts';
          if (id.includes('three') || id.includes('ogl')) return 'vendor-3d';
          if (id.includes('leaflet')) return 'vendor-maps';
          if (id.includes('react') || id.includes('scheduler') || id.includes('@remix-run') || id.includes('use-sync-external-store')) return 'vendor-react';
          return 'vendor';
        },
      },
    },
  },
}));
