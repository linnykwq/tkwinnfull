tkwinn_final starter


- Mobile-first React front-end (Vite) with a PG Soft style lobby and bottom navigation.
- Express server with Pixup & PG Soft integration placeholders via environment variables.

Quick start:
1. server: cd server && npm install && npm run init:db && node server.js
2. web: cd web && npm install && npm run dev

Put your secrets in server/.env (copy .env.example)
- PIXUP_CLIENT_ID, PIXUP_CLIENT_SECRET
- PGSOFT_AGENT, PGSOFT_API_KEY

Security: never commit real credentials to git.
