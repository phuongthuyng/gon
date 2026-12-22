# Static output: build once on the native platform, then copy into an amd64 or arm64 nginx image.
FROM --platform=$BUILDPLATFORM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
# Public, non-secret build-time settings (Sentry DSN and PostHog key are designed to be public).
ARG VITE_SENTRY_DSN
ARG VITE_POSTHOG_KEY
ARG VITE_SHORT_HOST
ARG VITE_RELEASE
RUN npm run build

FROM nginxinc/nginx-unprivileged:1.29-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 8080
