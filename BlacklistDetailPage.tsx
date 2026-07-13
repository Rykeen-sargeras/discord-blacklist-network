{
  "name": "@blacklist/bot",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "main": "./dist/index.js",
  "scripts": {
    "build": "tsc -p tsconfig.json",
    "dev": "tsx watch src/index.ts",
    "start": "node dist/index.js",
    "lint": "eslint src tests",
    "test": "vitest run"
  },
  "dependencies": {
    "@blacklist/config": "workspace:*",
    "@blacklist/database": "workspace:*",
    "@blacklist/shared": "workspace:*",
    "bullmq": "^5.52.2",
    "discord.js": "^14.26.4",
    "ioredis": "^5.6.1",
    "pino": "^9.7.0"
  }
}
