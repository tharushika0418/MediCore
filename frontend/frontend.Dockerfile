# ---------- Stage 1: build the React app ----------
FROM node:22-alpine AS builder
WORKDIR /app

# Install dependencies first (cached until package files change)
COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build

# ---------- Stage 2: serve it with nginx (runs as non-root) ----------
FROM nginxinc/nginx-unprivileged:1.27-alpine

COPY nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=builder /app/dist /usr/share/nginx/html

ENV API_GATEWAY_URL=http://api-gateway:4004

EXPOSE 3000
