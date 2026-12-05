# Operations, Environments & Deployment Guide

Quick reference for running Gold Passport locally, deploying to the server, pushing mobile OTA updates, and changing server URLs or release phases.

---

## 1. Running Locally

### Full local stack (Docker)
Uses [docker-compose.yml](../docker-compose.yml) (Postgres on `5433`, Spring Boot backend on `8080`, Next.js web on `3000`):

```bash
# Start or rebuild everything (keeps existing database & uploaded files)
docker compose up -d --build

# Rebuild only the backend after Java changes
docker compose up -d --build backend

# View backend logs
docker compose logs -f backend
```

> **Data persistence:** Postgres data (`pgdata` volume) and uploaded files (`storage` volume) are preserved across `docker compose up -d --build`. Hibernate uses `ddl-auto: none`, so Flyway never wipes existing data. Only `docker compose down -v` deletes volumes.

### Direct local dev (without Docker for web/mobile)
- **Web (`apps/web`):** configured via [apps/web/.env.local](../apps/web/.env.local):
  ```env
  NEXT_PUBLIC_API_BASE_URL=http://localhost:8080
  NEXT_PUBLIC_RELEASE_PHASE=2
  ```
- **Mobile (`apps/mobile`):** configured via [apps/mobile/.env](../apps/mobile/.env):
  ```env
  EXPO_PUBLIC_API_BASE_URL=http://192.168.1.170:8080
  EXPO_PUBLIC_RELEASE_PHASE=2
  ```
  *(Use your machine's LAN IP for a physical phone, or `http://10.0.2.2:8080` for an Android emulator.)*

---

## 2. Server Deployment (`https://pmdgold.ssbsoft.com`)

From the project root (`/home/ssb/Gold-Passport`), run:

```bash
./scripts/deploy-pmdgold.sh
```

What [deploy-pmdgold.sh](../scripts/deploy-pmdgold.sh) does:
1. Syncs the codebase to `ubuntu@13.200.119.156:~/gold-passport/` via `rsync`.
2. Rebuilds and restarts `postgres`, `backend`, and `web` using [docker-compose.prod.yml](../docker-compose.prod.yml) (preserves `pgdata` and `storage` volumes).
3. Updates Nginx ([nginx-pmdgold.conf](../scripts/nginx-pmdgold.conf)) and ensures SSL + systemd auto-start are enabled.

> **Note:** Deploying the server updates **backend** and **web** only. Mobile app changes must be pushed via EAS Update (OTA) or a new EAS Build.

---

## 3. Mobile App Builds & OTA Updates (Expo / EAS)

### EAS Build profiles ([eas.json](../apps/mobile/eas.json))
| Profile | Purpose | Output | API URL | Release Phase |
| --- | --- | --- | --- | --- |
| `development` | Local dev client | Dev APK | `http://10.0.2.2:8080` | All |
| `preview` | Server testing / direct phone install | **APK** | `https://pmdgold.ssbsoft.com` | `2` |
| `production` | Google Play Store submission | **AAB** | `https://pmdgold.ssbsoft.com` | `2` |

### Pushing an OTA Update (JS/UI/text changes — no new APK needed)
Run from the project root:
```bash
npm --prefix apps/mobile run ota:preview -- --message "Your update description"
```
Or from inside `apps/mobile`:
```bash
npm run ota:preview -- --message "Your update description"
```
*(Use `ota:production` for store builds on the `production` channel.)*

**Why `npm run ota:preview`?**  
When `eas update` runs locally, Expo CLI loads `apps/mobile/.env` (which has your local LAN IP). The `ota:preview` script in [apps/mobile/package.json](../apps/mobile/package.json) explicitly sets `EXPO_PUBLIC_API_BASE_URL=https://pmdgold.ssbsoft.com` and `EXPO_PUBLIC_RELEASE_PHASE=2` so the OTA bundle always points to the server.

### How OTA updates behave on the phone
- On launch (in non-dev builds), [_layout.tsx](../apps/mobile/src/app/_layout.tsx) checks `Updates.checkForUpdateAsync()` and downloads any new update in the background.
- When ready, an alert prompts **Restart now** or **On next restart** (tapping **On next restart** applies the already-downloaded update the next time the user closes and reopens the app).
- Note that the prompt text itself is shown by the *currently running* bundle before restart; text changes to the prompt appear on subsequent OTA updates.
- The bottom of the **Profile** screen ([SharedScreens.tsx](../apps/mobile/src/components/SharedScreens.tsx)) displays `Version 1.0.0 (<channel> · <updateId | embedded>)` so you can verify which OTA update is active.

### Building a new APK (only when native code or `app.json` changes)
Required if you add/remove native libraries or edit native settings (`plugins`, permissions, icons, `version`, `runtimeVersion`, `updates`) in [apps/mobile/app.json](../apps/mobile/app.json):
```bash
cd apps/mobile && npx eas-cli build --platform android --profile preview
```

---

## 4. Checklist: Changing the Server URL, IP, or Release Phase

If you move to a new server domain/IP or bump the release phase (`1` → `5`), update these places:

| Area | File | What to change |
| --- | --- | --- |
| **Local Docker** | [docker-compose.yml](../docker-compose.yml) | `web` build args (`NEXT_PUBLIC_API_BASE_URL`, `NEXT_PUBLIC_RELEASE_PHASE`) and `backend` `PMD_AUTH_CORS_ALLOWED_ORIGINS` |
| **Prod Docker** | [docker-compose.prod.yml](../docker-compose.prod.yml) | `web` build args (`NEXT_PUBLIC_API_BASE_URL`, `NEXT_PUBLIC_RELEASE_PHASE`) and `backend` `PMD_AUTH_CORS_ALLOWED_ORIGINS` |
| **Prod Nginx & Deploy** | [nginx-pmdgold.conf](../scripts/nginx-pmdgold.conf), [deploy-pmdgold.sh](../scripts/deploy-pmdgold.sh) | `server_name`, Certbot domain, SSH `HOST` / `KEY` / `TARGET_DIR` |
| **Web Local Dev** | [apps/web/.env.local](../apps/web/.env.local) | `NEXT_PUBLIC_API_BASE_URL`, `NEXT_PUBLIC_RELEASE_PHASE` |
| **Mobile Local Dev** | [apps/mobile/.env](../apps/mobile/.env) | `EXPO_PUBLIC_API_BASE_URL` (local LAN IP/port), `EXPO_PUBLIC_RELEASE_PHASE` |
| **Mobile EAS Builds** | [apps/mobile/eas.json](../apps/mobile/eas.json) | `preview` & `production` `env.EXPO_PUBLIC_API_BASE_URL` and `env.EXPO_PUBLIC_RELEASE_PHASE` |
| **Mobile OTA Scripts** | [apps/mobile/package.json](../apps/mobile/package.json) | `ota:preview` & `ota:production` `EXPO_PUBLIC_API_BASE_URL` and `EXPO_PUBLIC_RELEASE_PHASE` |
