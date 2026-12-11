# Forza Infotainment: web app

The infotainment screen (React, Vite, TypeScript). The Python host app in the repository root serves its production
build (`dist/`) and feeds it live telemetry.

- **What it does and how it's built:** [docs/web.md](../docs/web.md)
- **Setting up, running and testing:** [CONTRIBUTING.md](../CONTRIBUTING.md)

```bash
npm run dev       # Vite on :5173, proxies /ws and /api to the Python app on :8080
npm run lint
npm test
npm run build     # type-check + production build into dist/
```
