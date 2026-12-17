# syntax=docker/dockerfile:1
# Serial (USB Arduino) -> backend bridge. glibc image: serialport ships ready-made binaries, no compiler needed.
FROM node:22-bookworm-slim

ENV NODE_ENV=production
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY bridge.js ./

# Unprivileged user; access to the serial device comes from group_add in docker-compose.yml.
USER node

ENV API_URL=http://backend:3000

CMD ["node", "bridge.js"]
