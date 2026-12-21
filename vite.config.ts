import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// 用相對路徑 + hash 路由，GitHub Pages 的子路徑（/df-support-prototype/）不用另外設定
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
})
