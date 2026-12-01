import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// GitHub Pages serves this project from /whack-a-ghost-3d/, so assets must load from that subpath.
export default defineConfig({
  base: '/whack-a-ghost-3d/',
  plugins: [react()],
});
