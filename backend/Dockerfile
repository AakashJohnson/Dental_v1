# DCI portal Node/Express backend
FROM node:20-alpine

WORKDIR /app

# Install deps first for better layer caching
COPY package*.json ./
RUN npm ci --omit=dev

COPY src ./src

ENV NODE_ENV=production
ENV PORT=5000
EXPOSE 5000

# Seed master data (idempotent) then start the API.
CMD ["sh", "-c", "node src/seed/seedMasterData.js && node src/server.js"]
