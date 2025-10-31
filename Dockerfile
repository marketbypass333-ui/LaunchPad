# Multi-stage Dockerfile for Strapi Social Media CMS

# Stage 1: Build Stage
FROM node:18-alpine AS builder

# Set working directory
WORKDIR /app

# Install build dependencies
RUN apk add --no-cache build-base gcc autoconf automake zlib-dev libpng-dev vips-dev

# Copy package files
COPY strapi/package*.json strapi/yarn.lock ./

# Install dependencies
RUN yarn install --frozen-lockfile

# Copy application code
COPY strapi/ ./

# Build Strapi
ENV NODE_ENV=production
RUN yarn build

# Stage 2: Production Stage
FROM node:18-alpine

# Install production dependencies
RUN apk add --no-cache vips-dev

# Create app directory
WORKDIR /app

# Copy package files
COPY strapi/package*.json strapi/yarn.lock ./

# Install production dependencies only
RUN yarn install --frozen-lockfile --production

# Copy built application from builder
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/public ./public
COPY --from=builder /app/config ./config
COPY --from=builder /app/database ./database
COPY --from=builder /app/src ./src

# Create necessary directories
RUN mkdir -p /app/public/uploads

# Set environment variables
ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=1337

# Expose port
EXPOSE 1337

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=60s --retries=3 \
  CMD node -e "require('http').get('http://localhost:1337/_health', (r) => {process.exit(r.statusCode === 200 ? 0 : 1)})"

# Start Strapi
CMD ["yarn", "start"]
