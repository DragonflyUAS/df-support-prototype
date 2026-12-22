import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// GitHub Pages 的專案網址在 /df-support-prototype/ 底下；本機開發也掛同一個路徑，路徑問題在本機就看得到
export default defineConfig({
  base: '/df-support-prototype/',
  plugins: [react(), tailwindcss()],
})
