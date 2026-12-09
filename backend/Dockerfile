# ── Build stage: compile native deps (argon2) ──
FROM node:22-alpine AS builder
RUN apk add --no-cache python3 make g++
WORKDIR /app
COPY package*.json ./
RUN npm install --omit=dev

# ── Production stage ──
FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY --from=builder /app/node_modules node_modules
COPY package.json .
COPY src/ src/
RUN mkdir -p logs uploads/evidence && chown -R node:node logs uploads
EXPOSE 4000
USER node
CMD ["node", "src/server.js"]
