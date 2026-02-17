FROM node:20-alpine AS build
WORKDIR /app
COPY package.json ./
RUN npm i
COPY . .
ARG VITE_API_BASE
ARG VITE_APP_NAME
ENV VITE_API_BASE=${VITE_API_BASE}
ENV VITE_APP_NAME=${VITE_APP_NAME}
RUN npm run build

FROM nginx:alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
