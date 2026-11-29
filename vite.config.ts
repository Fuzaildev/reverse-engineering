import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import { promptPlanPlugin } from './promptPlanPlugin.ts'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), promptPlanPlugin()],
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
})
