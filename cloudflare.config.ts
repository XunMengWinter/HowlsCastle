import { defineConfig } from 'cf/config'

export default defineConfig(({ isPreview }) => ({
  worker: {
    name: 'howls-castle',
    compatibilityDate: '2026-12-13',
    domains: isPreview ? [] : ['howls-castle.aicoding101.app'],
    observability: {
      enabled: true,
      traces: {
        enabled: true,
      },
    },
  },
}))
