# Build stage
FROM node:20-slim AS build

# Accept build arguments for environment variables
ARG VITE_API_URL
ENV VITE_API_URL=$VITE_API_URL
ARG VITE_KEYCLOAK_URL
ENV VITE_KEYCLOAK_URL=$VITE_KEYCLOAK_URL
ARG VITE_KEYCLOAK_CLIENT_ID
ENV VITE_KEYCLOAK_CLIENT_ID=$VITE_KEYCLOAK_CLIENT_ID

WORKDIR /app

# Copy package files and install dependencies
COPY package*.json ./
RUN npm install

# Copy source and build
COPY . .
RUN npm run build

# Production stage
FROM nginx:stable-alpine

# Copy built assets from build stage
COPY --from=build /app/dist /usr/share/nginx/html

# Copy nginx configuration
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

# Use a shell command to replace placeholders with environment variables or defaults
CMD ["sh", "-c", "UPSTREAM=\"${BACKEND_HOST:-qr-backend}\"; UPSTREAM=$(echo $UPSTREAM | sed 's|/$||'); if ! echo \"$UPSTREAM\" | grep -q '://'; then UPSTREAM=\"http://${UPSTREAM}:${BACKEND_PORT:-8000}\"; fi; sed -i \"s|__BACKEND_UPSTREAM__|$UPSTREAM|g\" /etc/nginx/conf.d/default.conf && nginx -g 'daemon off;'"]
