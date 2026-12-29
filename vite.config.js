import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'
import path from 'path'
import { fileURLToPath } from 'url'
import youtubeSearchHandler from './api/youtube-search.js'
import youtubePlaylistHandler from './api/youtube-playlist.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

// Custom Vite plugin to handle /api/youtube-search in local development and preview
const youtubeSearchDevPlugin = () => {
  const handler = async (req, res) => {
    const url = new URL(req.url, 'http://localhost:5173');
    const q = url.searchParams.get('q') || url.searchParams.get('query') || '';

    const mockReq = {
      query: { q },
      method: req.method
    };

    const mockRes = {
      statusCode: 200,
      headers: {},
      setHeader(name, value) {
        this.headers[name] = value;
        res.setHeader(name, value);
      },
      status(code) {
        this.statusCode = code;
        res.statusCode = code;
        return this;
      },
      json(data) {
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify(data));
      },
      end(data) {
        res.end(data);
      }
    };

    try {
      await youtubeSearchHandler(mockReq, mockRes);
    } catch (err) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ error: err.message, results: [] }));
    }
  };

  return {
    name: 'youtube-search-dev-server',
    configureServer(server) {
      server.middlewares.use('/api/youtube-search', handler);
      server.middlewares.use('/api/youtube-playlist', async (req, res) => {
        const url = new URL(req.url, 'http://localhost:5173');
        const mockReq = {
          query: {
            url: url.searchParams.get('url') || '',
            list: url.searchParams.get('list') || '',
          },
          method: req.method,
        };
        const mockRes = {
          statusCode: 200,
          setHeader(name, value) { res.setHeader(name, value); },
          status(code) { this.statusCode = code; res.statusCode = code; return this; },
          json(data) { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(data)); },
          end(data) { res.end(data); },
        };
        try {
          await youtubePlaylistHandler(mockReq, mockRes);
        } catch (err) {
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ error: err.message, tracks: [] }));
        }
      });
    },
    configurePreviewServer(server) {
      server.middlewares.use('/api/youtube-search', handler);
      server.middlewares.use('/api/youtube-playlist', async (req, res) => {
        const url = new URL(req.url, 'http://localhost:5173');
        const mockReq = {
          query: {
            url: url.searchParams.get('url') || '',
            list: url.searchParams.get('list') || '',
          },
          method: req.method,
        };
        const mockRes = {
          statusCode: 200,
          setHeader(name, value) { res.setHeader(name, value); },
          status(code) { this.statusCode = code; res.statusCode = code; return this; },
          json(data) { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(data)); },
          end(data) { res.end(data); },
        };
        try {
          await youtubePlaylistHandler(mockReq, mockRes);
        } catch (err) {
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ error: err.message, tracks: [] }));
        }
      });
    }
  };
};

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), youtubeSearchDevPlugin()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src')
    }
  },
  build: {
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (id.includes('firebase')) return 'firebase-vendor';
            if (id.includes('@mediapipe')) return 'mediapipe-vendor';
            if (id.includes('lucide-react')) return 'lucide-vendor';
            if (id.includes('react-dom') || id.includes('/react/')) return 'react-vendor';
          }
        }
      }
    }
  },
  server: {
    proxy: {
      '/api/wallhaven': {
        target: 'https://wallhaven.cc/api/v1',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/wallhaven/, '')
      }
    }
  }
})
