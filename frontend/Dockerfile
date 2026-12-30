
# ============================================
# BUILD STAGE
# ============================================
FROM node:22-alpine AS builder

WORKDIR /app

# Install dependencies
COPY package*.json ./
RUN npm ci

# Copy frontend source and public assets
COPY . .

# API configuration
ARG API_BASE_URL=/api
ENV API_BASE_URL=${API_BASE_URL}

# Build production application
RUN printf 'API_BASE_URL=%s\n' "$API_BASE_URL" > .env \
    && npm run build


# ============================================
# PRODUCTION STAGE - NGINX
# ============================================
FROM nginx:alpine

# Copy compiled React/Vite application
COPY --from=builder /app/dist /usr/share/nginx/html

# Explicitly copy favicon
COPY --from=builder /app/public/favicon.png /usr/share/nginx/html/favicon.png

# Nginx configuration
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
