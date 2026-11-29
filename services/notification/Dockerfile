# Stage 1: Build & compile TypeScript (+ copy EJS templates to dist/templates)
FROM node:22-alpine AS builder
WORKDIR /app

COPY package*.json tsconfig.json ./
RUN npm ci

COPY src ./src
RUN npm run build

# Stage 2: Production runtime image
FROM node:22-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV PINO_PRETTY=false

COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

# dist includes compiled JS and dist/templates
COPY --from=builder --chown=node:node /app/dist ./dist

USER node
EXPOSE 5007
CMD ["node", "dist/index.js"]
