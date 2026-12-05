FROM node:22-bookworm-slim
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY backend ./backend
COPY frontend ./frontend
COPY supabase ./supabase
COPY scripts ./scripts

ENV NODE_ENV=production HOST=0.0.0.0 PORT=8082 DB_PATH=/data/lastone.db
RUN mkdir -p /data && chown -R node:node /data /app
USER node
EXPOSE 8082
CMD ["node", "backend/server.js"]
