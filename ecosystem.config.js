/**
 * PM2 Ecosystem Configuration
 * For production process management
 */

module.exports = {
  apps: [
    {
      name: 'social-cms-strapi',
      cwd: './strapi',
      script: 'yarn',
      args: 'start',
      instances: 2, // Use 2 instances for load balancing
      exec_mode: 'cluster',
      env: {
        NODE_ENV: 'production',
        HOST: '0.0.0.0',
        PORT: 1337,
      },
      env_production: {
        NODE_ENV: 'production',
      },
      error_file: './logs/strapi-error.log',
      out_file: './logs/strapi-out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
      merge_logs: true,
      max_memory_restart: '1G',
      autorestart: true,
      watch: false,
      max_restarts: 10,
      min_uptime: '10s',
      listen_timeout: 10000,
      kill_timeout: 5000,
    },
    {
      name: 'social-cms-scheduler',
      cwd: './strapi',
      script: 'node',
      args: './src/plugins/social-media-integration/workers/scheduler-worker.js',
      instances: 1,
      exec_mode: 'fork',
      env: {
        NODE_ENV: 'production',
        WORKER_TYPE: 'scheduler',
      },
      error_file: './logs/scheduler-error.log',
      out_file: './logs/scheduler-out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
      merge_logs: true,
      max_memory_restart: '512M',
      autorestart: true,
      watch: false,
      cron_restart: '0 0 * * *', // Restart daily at midnight
    },
    {
      name: 'social-cms-analytics',
      cwd: './strapi',
      script: 'node',
      args: './src/plugins/social-media-integration/workers/analytics-worker.js',
      instances: 1,
      exec_mode: 'fork',
      env: {
        NODE_ENV: 'production',
        WORKER_TYPE: 'analytics',
      },
      error_file: './logs/analytics-error.log',
      out_file: './logs/analytics-out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
      merge_logs: true,
      max_memory_restart: '512M',
      autorestart: true,
      watch: false,
      cron_restart: '0 */6 * * *', // Restart every 6 hours
    },
  ],

  deploy: {
    production: {
      user: 'deploy',
      host: ['production-server.com'],
      ref: 'origin/main',
      repo: 'git@github.com:marketbypass333-ui/LaunchPad.git',
      path: '/var/www/social-cms',
      'post-deploy': 'cd strapi && yarn install --production && yarn build && pm2 reload ecosystem.config.js --env production',
      'pre-deploy-local': 'echo "Deploying to production"',
      env: {
        NODE_ENV: 'production',
      },
    },
    staging: {
      user: 'deploy',
      host: ['staging-server.com'],
      ref: 'origin/develop',
      repo: 'git@github.com:marketbypass333-ui/LaunchPad.git',
      path: '/var/www/social-cms-staging',
      'post-deploy': 'cd strapi && yarn install && yarn build && pm2 reload ecosystem.config.js --env staging',
      env: {
        NODE_ENV: 'staging',
      },
    },
  },
};
