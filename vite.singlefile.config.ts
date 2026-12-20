import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';
import {viteSingleFile} from 'vite-plugin-singlefile';

/**
 * Builds a single, self-contained HTML file at release/driftkey.html that
 * anyone can download from GitHub and double-click in their browser with no
 * server or Node.js required.
 */
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    viteSingleFile({
      removeViteModuleLoader: true,
    }),
    {
      name: 'finalize-standalone-driftkey-html',
      apply: 'build',
      closeBundle(error?: Error): void {
        if (error) return;
        const releaseDir = path.resolve(__dirname, 'release');
        const builtIndex = path.join(releaseDir, 'index.html');
        const targetFile = path.join(releaseDir, 'driftkey.html');
        if (!fs.existsSync(builtIndex)) return;

        let html = fs.readFileSync(builtIndex, 'utf8');

        // Inline favicon SVG so opening via file:// has zero missing asset requests
        const iconPath = path.resolve(__dirname, 'public/icon.svg');
        if (fs.existsSync(iconPath)) {
          const iconSvg = fs.readFileSync(iconPath, 'utf8').trim();
          const iconDataUri = `data:image/svg+xml,${encodeURIComponent(iconSvg)}`;
          html = html.replace(
            /<link rel="icon"[^>]*>/i,
            `<link rel="icon" type="image/svg+xml" href="${iconDataUri}" />`,
          );
        }

        // Remove root-relative apple-touch-icon reference that doesn't exist on file://
        html = html.replace(/^\s*<link rel="apple-touch-icon"[^>]*>\s*\n?/im, '');

        fs.writeFileSync(targetFile, html, 'utf8');
        fs.unlinkSync(builtIndex);

        // Remove any stray public assets copied into release/ so only driftkey.html lives there
        for (const entry of fs.readdirSync(releaseDir)) {
          if (entry !== 'driftkey.html') {
            fs.rmSync(path.join(releaseDir, entry), {recursive: true, force: true});
          }
        }
      },
    },
  ],
  publicDir: false,
  resolve: {
    dedupe: ['react', 'react-dom'],
    alias: {
      '@': path.resolve(__dirname, '.'),
    },
  },
  build: {
    outDir: 'release',
    emptyOutDir: true,
    assetsInlineLimit: 100_000_000,
    cssCodeSplit: false,
  },
});
