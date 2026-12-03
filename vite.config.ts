import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { defineConfig, type Plugin } from 'vite';
import { SEO_PAGES, getSeoTitle, getSeoDescription } from './src/data/seoData';

const SITE_URL = 'https://soulindorus.site';

function escapeAttr(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
}

/**
 * After the build, write one HTML page per section (dist/heritage/index.html, ...)
 * with that section's title, description and canonical address, and a matching
 * sitemap.xml. Any static host can then serve /heritage directly, and search engines
 * and link previews see the right text for each page.
 */
function sectionPagesPlugin(): Plugin {
  let outDir = 'dist';
  return {
    name: 'soul-section-pages',
    apply: 'build',
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      const indexPath = path.join(outDir, 'index.html');
      if (!fs.existsSync(indexPath)) return;
      const baseHtml = fs.readFileSync(indexPath, 'utf8');
      const today = new Date().toISOString().slice(0, 10);
      const urls: string[] = [];

      for (const section of Object.keys(SEO_PAGES)) {
        const url = section === 'home' ? `${SITE_URL}/` : `${SITE_URL}/${section}`;
        urls.push(url);
        const title = escapeAttr(getSeoTitle(section, 'en'));
        const description = escapeAttr(getSeoDescription(section, 'en'));
        const html = baseHtml
          .replace(/<title>[\s\S]*?<\/title>/, `<title>${title}</title>`)
          .replace(/(<meta name="description" content=")[^"]*(")/, `$1${description}$2`)
          .replace(/(<meta property="og:title" content=")[^"]*(")/, `$1${title}$2`)
          .replace(/(<meta property="og:description" content=")[^"]*(")/, `$1${description}$2`)
          .replace(/(<meta property="og:url" content=")[^"]*(")/, `$1${url}$2`)
          .replace(/(<meta name="twitter:title" content=")[^"]*(")/, `$1${title}$2`)
          .replace(/(<meta name="twitter:description" content=")[^"]*(")/, `$1${description}$2`)
          .replace(/(<link rel="canonical" href=")[^"]*(")/, `$1${url}$2`);

        if (section === 'home') {
          fs.writeFileSync(indexPath, html);
        } else {
          fs.mkdirSync(path.join(outDir, section), { recursive: true });
          fs.writeFileSync(path.join(outDir, section, 'index.html'), html);
        }
      }

      const sitemap =
        '<?xml version="1.0" encoding="UTF-8"?>\n' +
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
        urls
          .map(
            (u) =>
              `  <url>\n    <loc>${u}</loc>\n    <lastmod>${today}</lastmod>\n    <priority>${u.endsWith('.site/') ? '1.0' : u.endsWith('/language') ? '0.95' : '0.8'}</priority>\n  </url>`
          )
          .join('\n') +
        '\n</urlset>\n';
      fs.writeFileSync(path.join(outDir, 'sitemap.xml'), sitemap);
    },
  };
}

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss(), sectionPagesPlugin()],
    resolve: {
      alias: {
        '@': path.resolve('.'),
      },
    },
    server: {
      port: 3000,
      host: '0.0.0.0',
      allowedHosts: true as const,
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
