# Deployment Guide - Social Media Content Management System

## Table of Contents
1. [Prerequisites](#prerequisites)
2. [Local Development Setup](#local-development-setup)
3. [Docker Deployment](#docker-deployment)
4. [Production Deployment](#production-deployment)
5. [Environment Configuration](#environment-configuration)
6. [Database Migration](#database-migration)
7. [Monitoring & Logging](#monitoring--logging)
8. [Troubleshooting](#troubleshooting)

## Prerequisites

### Required Software
- Node.js 18+ LTS
- Yarn or npm
- PostgreSQL 14+
- Redis 7+
- Docker & Docker Compose (for containerized deployment)

### Required Accounts & API Keys
- Facebook Developer Account with App ID & Secret
- Twitter Developer Account with API credentials
- LinkedIn Developer Account
- TikTok Developer Account
- AWS Account (for S3 storage)
- SMTP Email Service

## Local Development Setup

### 1. Clone the Repository
```bash
git clone https://github.com/marketbypass333-ui/LaunchPad.git
cd LaunchPad
```

### 2. Install Dependencies
```bash
# Install root dependencies
yarn install

# Install Strapi dependencies
cd strapi
yarn install
```

### 3. Configure Environment Variables
```bash
# Copy environment template
cp .env.example .env

# Edit .env file with your credentials
nano .env
```

Key variables to configure:
```env
DATABASE_CLIENT=postgres
DATABASE_HOST=localhost
DATABASE_PORT=5432
DATABASE_NAME=social_cms_db
DATABASE_USERNAME=your_db_user
DATABASE_PASSWORD=your_db_password

JWT_SECRET=generate_random_64_char_string
ADMIN_JWT_SECRET=generate_random_64_char_string
API_TOKEN_SALT=generate_random_64_char_string
APP_KEYS=key1,key2,key3,key4

# Social Media OAuth Credentials
FACEBOOK_CLIENT_ID=your_facebook_app_id
FACEBOOK_CLIENT_SECRET=your_facebook_app_secret
TWITTER_CLIENT_ID=your_twitter_client_id
TWITTER_CLIENT_SECRET=your_twitter_client_secret
# ... add other platform credentials
```

### 4. Setup Database
```bash
# Create PostgreSQL database
createdb social_cms_db

# Run migrations (automatic on first start)
cd strapi
yarn develop
```

### 5. Seed Initial Data (Optional)
```bash
cd strapi
yarn strapi import -f ./data/export_20250116105447.tar.gz --force
```

### 6. Start Development Server
```bash
# Start Strapi
cd strapi
yarn develop

# Access admin panel at http://localhost:1337/admin
```

## Docker Deployment

### Using Docker Compose

1. **Configure environment variables**
```bash
cp .env.example .env
# Edit .env with your production values
```

2. **Build and start services**
```bash
docker-compose up -d
```

3. **Check service status**
```bash
docker-compose ps
docker-compose logs -f strapi
```

4. **Access the application**
- Admin Panel: http://localhost:1337/admin
- API: http://localhost:1337/api

### Docker Commands

```bash
# Stop services
docker-compose down

# Rebuild services
docker-compose up -d --build

# View logs
docker-compose logs -f [service-name]

# Execute commands in container
docker-compose exec strapi yarn strapi [command]

# Database backup
docker-compose exec postgres pg_dump -U strapi social_cms_db > backup.sql

# Database restore
docker-compose exec -T postgres psql -U strapi social_cms_db < backup.sql
```

## Production Deployment

### Option 1: Direct Server Deployment

#### 1. Server Setup (Ubuntu 22.04)
```bash
# Update system
sudo apt update && sudo apt upgrade -y

# Install Node.js
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt install -y nodejs

# Install Yarn
npm install -g yarn

# Install PostgreSQL
sudo apt install -y postgresql postgresql-contrib

# Install Redis
sudo apt install -y redis-server

# Install Nginx
sudo apt install -y nginx

# Install PM2 for process management
npm install -g pm2
```

#### 2. Database Setup
```bash
sudo -u postgres psql

CREATE DATABASE social_cms_db;
CREATE USER strapi WITH ENCRYPTED PASSWORD 'secure_password';
GRANT ALL PRIVILEGES ON DATABASE social_cms_db TO strapi;
\q
```

#### 3. Application Deployment
```bash
# Clone repository
cd /var/www
git clone https://github.com/marketbypass333-ui/LaunchPad.git social-cms
cd social-cms

# Install dependencies
cd strapi
yarn install --production

# Configure environment
cp .env.example .env
nano .env

# Build application
NODE_ENV=production yarn build

# Start with PM2
pm2 start ecosystem.config.js
pm2 save
pm2 startup
```

#### 4. Nginx Configuration
```bash
sudo nano /etc/nginx/sites-available/social-cms
```

```nginx
server {
    listen 80;
    server_name yourdomain.com;

    location / {
        proxy_pass http://localhost:1337;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    client_max_body_size 100M;
}
```

```bash
sudo ln -s /etc/nginx/sites-available/social-cms /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl restart nginx
```

#### 5. SSL Certificate (Let's Encrypt)
```bash
sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d yourdomain.com
```

### Option 2: Cloud Platform Deployment

#### Deploy to Strapi Cloud
1. Push your code to GitHub
2. Visit [Strapi Cloud Console](https://cloud.strapi.io)
3. Connect your GitHub repository
4. Configure environment variables
5. Deploy

#### Deploy to Heroku
```bash
heroku create social-cms-app
heroku addons:create heroku-postgresql:hobby-dev
heroku addons:create heroku-redis:hobby-dev
heroku config:set NODE_ENV=production
git push heroku main
```

#### Deploy to AWS (Elastic Beanstalk)
```bash
eb init social-cms --platform node.js --region us-east-1
eb create social-cms-env
eb deploy
```

## Environment Configuration

### Production Environment Variables

```env
# Server
HOST=0.0.0.0
PORT=1337
NODE_ENV=production

# Security
APP_KEYS=prod_key1,prod_key2,prod_key3,prod_key4
API_TOKEN_SALT=production_secure_salt
ADMIN_JWT_SECRET=production_admin_secret
JWT_SECRET=production_jwt_secret

# Database (Production)
DATABASE_CLIENT=postgres
DATABASE_HOST=your-db-host.rds.amazonaws.com
DATABASE_PORT=5432
DATABASE_NAME=social_cms_prod
DATABASE_USERNAME=admin
DATABASE_PASSWORD=secure_password
DATABASE_SSL=true

# Redis (Production)
REDIS_URL=redis://your-redis-host:6379
REDIS_PASSWORD=redis_secure_password

# AWS S3
AWS_ACCESS_KEY_ID=YOUR_ACCESS_KEY
AWS_ACCESS_SECRET=YOUR_SECRET_KEY
AWS_REGION=us-east-1
AWS_BUCKET=social-cms-production-media

# Social Media OAuth (Production)
FACEBOOK_CLIENT_ID=production_app_id
FACEBOOK_CLIENT_SECRET=production_app_secret
FACEBOOK_CALLBACK_URL=https://yourdomain.com/api/connect/facebook/callback

# Email (Production SMTP)
SMTP_HOST=smtp.sendgrid.net
SMTP_PORT=587
SMTP_USERNAME=apikey
SMTP_PASSWORD=your_sendgrid_api_key
SMTP_FROM=noreply@yourdomain.com

# Monitoring
SENTRY_DSN=your_sentry_dsn
NEW_RELIC_LICENSE_KEY=your_new_relic_key

# CORS
CORS_ORIGIN=https://yourdomain.com,https://app.yourdomain.com

# Feature Flags
ENABLE_ANALYTICS_COLLECTION=true
ENABLE_SCHEDULED_POSTS=true
ENABLE_AUDIT_LOGS=true

# Rate Limiting
RATE_LIMIT_ENABLED=true
RATE_LIMIT_MAX_REQUESTS=1000
RATE_LIMIT_WINDOW_MS=900000
```

## Database Migration

### Manual Migration
```bash
cd strapi
yarn strapi migrate
```

### Zero-Downtime Migration
```bash
# 1. Backup current database
pg_dump social_cms_db > backup_$(date +%Y%m%d_%H%M%S).sql

# 2. Run migrations
yarn strapi migrate

# 3. Verify migration
yarn strapi migrate:status

# 4. Rollback if needed
yarn strapi migrate:rollback
```

## Monitoring & Logging

### Application Logs
```bash
# PM2 logs
pm2 logs strapi

# Docker logs
docker-compose logs -f strapi

# System logs
journalctl -u strapi -f
```

### Health Check Endpoint
```bash
curl https://yourdomain.com/_health
```

### Monitoring Setup

#### 1. PM2 Monitoring
```bash
pm2 install pm2-logrotate
pm2 set pm2-logrotate:max_size 10M
pm2 set pm2-logrotate:retain 30
```

#### 2. Setup Alerts
Configure alerting in your monitoring dashboard for:
- CPU usage > 80%
- Memory usage > 80%
- Response time > 2s
- Error rate > 5%
- Database connection failures

## Troubleshooting

### Common Issues

#### Database Connection Failed
```bash
# Check PostgreSQL status
sudo systemctl status postgresql

# Check connection
psql -h localhost -U strapi -d social_cms_db

# Verify credentials in .env file
```

#### Redis Connection Failed
```bash
# Check Redis status
sudo systemctl status redis

# Test connection
redis-cli ping
```

#### Port Already in Use
```bash
# Find process using port 1337
lsof -i :1337

# Kill process
kill -9 <PID>
```

#### Out of Memory
```bash
# Increase Node memory limit
NODE_OPTIONS="--max-old-space-size=4096" yarn start

# Or in PM2
pm2 start ecosystem.config.js --node-args="--max-old-space-size=4096"
```

### Performance Optimization

#### Database Optimization
```sql
-- Add indexes for frequently queried fields
CREATE INDEX idx_social_posts_status ON social_posts(post_status);
CREATE INDEX idx_social_posts_scheduled ON social_posts(scheduled_at);
CREATE INDEX idx_social_posts_tenant ON social_posts(tenant_id);

-- Analyze tables
ANALYZE social_posts;
ANALYZE campaigns;
```

#### Redis Cache Configuration
```bash
# Increase Redis memory
redis-cli CONFIG SET maxmemory 2gb
redis-cli CONFIG SET maxmemory-policy allkeys-lru
```

## Security Checklist

- [ ] Change all default passwords
- [ ] Enable SSL/TLS certificates
- [ ] Configure firewall rules
- [ ] Setup rate limiting
- [ ] Enable CORS for specific domains only
- [ ] Rotate API keys regularly
- [ ] Enable database SSL connections
- [ ] Setup automated backups
- [ ] Configure log rotation
- [ ] Enable audit logging
- [ ] Setup monitoring and alerts
- [ ] Implement DDoS protection

## Backup & Recovery

### Automated Backup Script
```bash
#!/bin/bash
# backup.sh

BACKUP_DIR="/var/backups/social-cms"
DATE=$(date +%Y%m%d_%H%M%S)

# Database backup
pg_dump -U strapi social_cms_db | gzip > $BACKUP_DIR/db_$DATE.sql.gz

# Media files backup
tar -czf $BACKUP_DIR/media_$DATE.tar.gz /var/www/social-cms/strapi/public/uploads

# Keep only last 30 days of backups
find $BACKUP_DIR -name "*.gz" -mtime +30 -delete

echo "Backup completed: $DATE"
```

### Setup Automated Backups
```bash
# Add to crontab
crontab -e

# Run daily at 2 AM
0 2 * * * /usr/local/bin/backup.sh
```

## Support

For issues and questions:
- GitHub Issues: https://github.com/marketbypass333-ui/LaunchPad/issues
- Documentation: https://docs.strapi.io
- Community Forum: https://forum.strapi.io
