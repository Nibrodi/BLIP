# Сервер Блипа. Один образ на обе зоны: что запускать, решает SERVER_ROLE (api | collector | all).
FROM node:22-slim
ENV NODE_ENV=production
WORKDIR /app
COPY package.json package-lock.json ./
# dev-зависимости (база в памяти для тестов) в образ не нужны
RUN npm ci --omit=dev && npm cache clean --force
COPY src ./src
COPY db ./db
COPY data ./data
COPY tools ./tools
USER node
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --retries=3 CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||8080)+'/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
# Миграции базы применяются сами при старте
CMD ["node", "src/main.js"]
