FROM node:20-alpine

WORKDIR /app

COPY package.json ./
RUN npm i --omit=dev

COPY src ./src
COPY ../seed ./seed

ENV PORT=3000
EXPOSE 3000

CMD ["node", "src/index.js"]
