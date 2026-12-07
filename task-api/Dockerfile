FROM node:24-alpine

ENV NODE_ENV=production

WORKDIR /app
RUN chown node:node /app

COPY --chown=node:node package.json package-lock.json ./
USER node
RUN npm ci --omit=dev

COPY --chown=node:node src ./src

EXPOSE 3001

CMD ["node", "src/server.js"]
