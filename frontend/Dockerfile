
# ============================================
# BUILD STAGE
# ============================================
FROM node:22-alpine AS builder

WORKDIR /app

COPY package*.json ./

RUN npm ci

COPY . .

ARG API_BASE_URL=/api

ENV API_BASE_URL=${API_BASE_URL}

RUN printf 'API_BASE_URL=%s\n' "$API_BASE_URL" > .env \
    && npm run build


# ============================================
# PRODUCTION STAGE
# ============================================
FROM nginx:alpine

COPY --from=builder /app/dist /usr/share/nginx/html

COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
