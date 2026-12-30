# ---- dev: Vite dev server dengan hot reload (dipakai docker compose) ----
FROM node:24-alpine AS dev
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
EXPOSE 5173
CMD ["npm", "run", "dev"]

# ---- build: hasil statis di /app/dist ----
FROM dev AS build
RUN npm run build

# ---- prod: aplikasi member (domain utama). Nginx menyajikan SPA dan mem-proxy /api ke backend ----
FROM nginx:1.29-alpine AS prod
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
# Halaman panel admin hanya ada di container frontend-admin
RUN rm -f /usr/share/nginx/html/admin.html
EXPOSE 80

# ---- prod-admin: panel admin (subdomain admin.) dari hasil build yang sama, tanpa PWA member ----
FROM nginx:1.29-alpine AS prod-admin
COPY nginx-admin.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
# Tanpa aplikasi member & PWA: hapus index.html, service worker, manifest, dan tautan manifest di admin.html
RUN cd /usr/share/nginx/html && rm -f index.html sw.js workbox-*.js push-sw.js manifest.webmanifest registerSW.js \
    && sed -i 's#<link rel="manifest"[^>]*>##' admin.html
EXPOSE 80
