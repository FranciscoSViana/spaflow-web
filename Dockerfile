# syntax=docker/dockerfile:1

FROM node:22-bookworm-slim AS build
WORKDIR /workspace

COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY angular.json tsconfig.json tsconfig.app.json ./
COPY src/ src/
COPY public/ public/

RUN ./node_modules/.bin/ng build --configuration=production --output-path=/out/web \
    && test -s /out/web/browser/index.html

FROM nginx:stable-alpine AS runtime

RUN rm -rf /usr/share/nginx/html/* \
    && mkdir -p /opt/spaflow

COPY --from=build --chown=nginx:nginx /out/web/browser/ /usr/share/nginx/html/
COPY docker/nginx.conf.template docker/start-nginx.sh /opt/spaflow/

RUN chmod 0555 /opt/spaflow/start-nginx.sh \
    && test -s /opt/spaflow/nginx.conf.template \
    && command -v envsubst >/dev/null \
    && test -s /etc/ssl/certs/ca-certificates.crt

ENV PORT=8080
EXPOSE 8080
USER nginx
ENTRYPOINT ["/bin/sh", "/opt/spaflow/start-nginx.sh"]
