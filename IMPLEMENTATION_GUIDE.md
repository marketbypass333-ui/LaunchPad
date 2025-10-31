# Implementation Guide - Social Media Content Management System

## Overview

This guide provides a comprehensive walkthrough for implementing and customizing the enterprise-grade social media content management system built on Strapi v5.

## Table of Contents

1. [Project Structure](#project-structure)
2. [Core Components](#core-components)
3. [Custom Plugin Development](#custom-plugin-development)
4. [Platform Integration](#platform-integration)
5. [Extending the System](#extending-the-system)
6. [Best Practices](#best-practices)
7. [Common Customizations](#common-customizations)

## Project Structure

```
LaunchPad/
├── strapi/                             # Strapi application
│   ├── src/
│   │   ├── api/                        # API endpoints
│   │   │   ├── social-post/            # Social post content type
│   │   │   │   ├── content-types/
│   │   │   │   ├── controllers/
│   │   │   │   ├── services/
│   │   │   │   └── routes/
│   │   │   ├── campaign/               # Campaign management
│   │   │   ├── social-account/         # Social account connections
│   │   │   ├── post-analytics/         # Post analytics
│   │   │   ├── campaign-analytics/     # Campaign analytics
│   │   │   ├── tenant/                 # Multi-tenancy
│   │   │   ├── approval-workflow/      # Approval workflows
│   │   │   ├── approval-request/       # Approval requests
│   │   │   ├── post-comment/           # Comments system
│   │   │   ├── tag/                    # Tagging system
│   │   │   ├── schedule-rule/          # Recurring schedules
│   │   │   ├── webhook-subscription/   # Webhook management
│   │   │   └── audit-log/              # Audit logging
│   │   │
│   │   ├── plugins/                    # Custom plugins
│   │   │   └── social-media-integration/
│   │   │       ├── server/
│   │   │       │   ├── services/
│   │   │       │   │   ├── publisher.ts      # Publishing service
│   │   │       │   │   ├── scheduler.ts      # Scheduling service
│   │   │       │   │   ├── formatter.ts      # Content formatting
│   │   │       │   │   ├── oauth.ts          # OAuth authentication
│   │   │       │   │   ├── analytics.ts      # Analytics collection
│   │   │       │   │   └── platforms/        # Platform-specific services
│   │   │       │   │       ├── facebook.ts
│   │   │       │   │       ├── instagram.ts
│   │   │       │   │       ├── twitter.ts
│   │   │       │   │       ├── linkedin.ts
│   │   │       │   │       └── tiktok.ts
│   │   │       │   ├── register.ts
│   │   │       │   ├── bootstrap.ts
│   │   │       │   └── index.ts
│   │   │       └── package.json
│   │   │
│   │   ├── middlewares/                # Custom middlewares
│   │   └── config/                     # Configuration
│   │
│   ├── config/                         # Strapi configuration
│   │   ├── database.ts
│   │   ├── server.ts
│   │   ├── admin.ts
│   │   └── plugins.ts
│   │
│   └── package.json
│
├── next/                               # Next.js frontend (optional)
├── .github/workflows/                  # CI/CD pipelines
├── docker-compose.yml                  # Docker setup
├── Dockerfile                          # Docker build
├── ecosystem.config.js                 # PM2 configuration
├── ARCHITECTURE.md                     # System architecture
├── API_DOCUMENTATION.md                # API documentation
├── DEPLOYMENT.md                       # Deployment guide
├── IMPLEMENTATION_GUIDE.md             # This file
└── README.md                           # Project overview
```

## Core Components

### 1. Content Types

#### Social Post (`api::social-post.social-post`)
Primary content type for social media posts.

**Key Fields:**
- `title`, `content`, `plainTextContent`
- `platforms` (JSON) - Array of platform configurations
- `postStatus` - draft, scheduled, publishing, published, failed, archived
- `scheduledAt`, `publishedAt`, `timezone`
- `approvalStatus` - draft, pending, approved, rejected, changes_requested
- Relations: campaign, author, approvers, tags, postAnalytics, comments

**Custom Methods:**
```typescript
// In service
async publish(postId, user) - Publish post to platforms
async schedule(postId, options) - Schedule for future
async generatePreview(postId) - Generate platform previews
async duplicate(postId, user) - Duplicate post
async bulkAction(action, ids, data) - Bulk operations
```

#### Campaign (`api::campaign.campaign`)
Marketing campaign management.

**Key Fields:**
- `name`, `description`, `slug`
- `startDate`, `endDate`, `budget`
- `campaignStatus` - planning, active, paused, completed, cancelled
- `goals` (JSON) - KPI targets
- Relations: socialPosts, team, owner, tags, campaignAnalytics

**Custom Methods:**
```typescript
async getAnalytics(campaignId) - Get campaign analytics
async calculateAnalytics(campaignId) - Recalculate metrics
async duplicate(campaignId, user) - Duplicate campaign
async getSummary(tenantId) - Dashboard summary
```

#### Social Account (`api::social-account.social-account`)
Connected social media accounts.

**Key Fields:**
- `platform` - facebook, instagram, twitter, linkedin, tiktok
- `accountId`, `accountName`, `username`
- `accessToken`, `refreshToken` (encrypted)
- `tokenExpiresAt`
- `accountMetadata` (JSON) - Platform-specific data

**Security:**
- Access tokens are encrypted
- Sensitive fields marked as `private`
- Automatic token refresh before expiration

### 2. Social Media Integration Plugin

Located at: `strapi/src/plugins/social-media-integration/`

#### Publisher Service
Handles content publishing to social platforms.

```typescript
// Usage
const publisher = strapi.plugin('social-media-integration').service('publisher');

// Publish to all platforms
await publisher.publishToAllPlatforms(post);

// Publish to specific platform
await publisher.publishToPlatform(post, platformConfig);

// Retry failed publication
await publisher.retryPublication(postId);

// Unpublish/delete from platforms
await publisher.unpublishPost(postId);
```

#### Scheduler Service
Manages scheduled post publishing.

```typescript
// Usage
const scheduler = strapi.plugin('social-media-integration').service('scheduler');

// Schedule post
await scheduler.schedulePost(post);

// Cancel scheduled post
await scheduler.cancelScheduledPost(postId);

// Reschedule
await scheduler.reschedulePost(postId, newDateTime);

// Process due posts (runs automatically every minute)
await scheduler.processScheduledPosts();
```

#### Formatter Service
Formats content for different platforms.

```typescript
// Usage
const formatter = strapi.plugin('social-media-integration').service('formatter');

// Format for specific platform
const formatted = await formatter.formatForPlatform(post, 'facebook', customizations);

// Validate content
const validation = await formatter.validateContent(post, 'instagram');

// Extract hashtags/mentions
const hashtags = formatter.extractHashtags(text);
const mentions = formatter.extractMentions(text, 'twitter');
```

#### OAuth Service
Handles OAuth authentication.

```typescript
// Usage
const oauth = strapi.plugin('social-media-integration').service('oauth');

// Initiate OAuth flow
const { authUrl, state } = await oauth.initiateOAuthFlow('facebook', redirectUri, state);

// Exchange code for token
const tokenData = await oauth.exchangeCodeForToken('facebook', code, redirectUri);

// Refresh token
const newToken = await oauth.refreshAccessToken('facebook', refreshToken);

// Store social account
await oauth.storeSocialAccount('facebook', tokenData, userId, tenantId);
```

#### Analytics Service
Collects and processes analytics.

```typescript
// Usage
const analytics = strapi.plugin('social-media-integration').service('analytics');

// Start collecting
await analytics.startCollecting(postId, platform, externalId);

// Fetch analytics
await analytics.fetchAnalytics(postId, platform);

// Batch fetch
await analytics.batchFetchAnalytics([postId1, postId2], 'facebook');

// Get summary
const summary = await analytics.getAnalyticsSummary(tenantId, { days: 30 });
```

### 3. Platform Services

Each platform has a dedicated service implementing:
- `publish(account, content)` - Publish content
- `getPostAnalytics(account, postId)` - Fetch analytics
- `deletePost(postId, accessToken)` - Delete post
- `getUserProfile(accessToken)` - Get user profile

#### Adding a New Platform

1. Create platform service:
```typescript
// strapi/src/plugins/social-media-integration/server/services/platforms/newplatform.ts
export default ({ strapi }) => ({
  async publish(account, content) {
    // Implementation
  },
  
  async getPostAnalytics(account, postId) {
    // Implementation
  },
  
  async deletePost(postId, accessToken) {
    // Implementation
  },
  
  async getUserProfile(accessToken) {
    // Implementation
  },
});
```

2. Register in services index:
```typescript
// server/services/index.ts
import newplatform from './platforms/newplatform';

export default {
  // ...other services
  newplatform,
};
```

3. Add OAuth configuration:
```typescript
// In oauth.ts
getPlatformOAuthConfig(platform) {
  const configs = {
    // ...existing platforms
    newplatform: {
      clientId: process.env.NEWPLATFORM_CLIENT_ID,
      clientSecret: process.env.NEWPLATFORM_CLIENT_SECRET,
      authorizationUrl: 'https://newplatform.com/oauth/authorize',
      tokenUrl: 'https://newplatform.com/oauth/token',
      scope: 'publish read_analytics',
    },
  };
  return configs[platform];
}
```

4. Update content type schema:
```json
// social-post/content-types/social-post/schema.json
"platform": {
  "type": "enumeration",
  "enum": ["facebook", "instagram", "twitter", "linkedin", "tiktok", "newplatform"]
}
```

## Platform Integration

### Facebook Integration

**Requirements:**
- Facebook Developer Account
- Create Facebook App
- Add "Facebook Login" product
- Configure OAuth redirect URIs
- Enable permissions: `pages_manage_posts`, `pages_read_engagement`

**Environment Variables:**
```env
FACEBOOK_CLIENT_ID=your_app_id
FACEBOOK_CLIENT_SECRET=your_app_secret
FACEBOOK_CALLBACK_URL=https://yourdomain.com/api/connect/facebook/callback
```

**Features:**
- Text, image, and video posts
- Multi-image albums
- Page posting
- Post analytics (impressions, engagement, reactions)
- Long-lived tokens (60 days)

### Instagram Integration

**Requirements:**
- Instagram Business Account
- Facebook Page connected to Instagram
- Facebook App with Instagram permissions

**Environment Variables:**
Uses Facebook OAuth credentials.

**Features:**
- Single image/video posts
- Carousel posts (up to 10 images)
- Caption with hashtags
- Post analytics via Facebook Graph API

### Twitter/X Integration

**Requirements:**
- Twitter Developer Account
- Create Twitter App with OAuth 2.0
- Enable permissions: `tweet.read`, `tweet.write`, `users.read`

**Environment Variables:**
```env
TWITTER_CLIENT_ID=your_client_id
TWITTER_CLIENT_SECRET=your_client_secret
TWITTER_CALLBACK_URL=https://yourdomain.com/api/connect/twitter/callback
```

**Features:**
- Text tweets (280 characters)
- Images (up to 4) or video (1)
- Thread support
- Tweet analytics (impressions, likes, retweets)

## Extending the System

### Adding Custom Fields to Content Types

1. Modify schema:
```json
// social-post/content-types/social-post/schema.json
{
  "attributes": {
    "customField": {
      "type": "string",
      "required": false
    }
  }
}
```

2. Update service logic if needed
3. Run Strapi to auto-generate migrations

### Creating Custom API Endpoints

1. Add route:
```typescript
// social-post/routes/custom-routes.ts
export default {
  routes: [
    {
      method: 'POST',
      path: '/social-posts/custom-action',
      handler: 'social-post.customAction',
    },
  ],
};
```

2. Add controller method:
```typescript
// social-post/controllers/social-post.ts
async customAction(ctx) {
  const result = await strapi
    .service('api::social-post.social-post')
    .customAction(ctx.request.body);
  return { data: result };
}
```

3. Add service method:
```typescript
// social-post/services/social-post.ts
async customAction(data) {
  // Implementation
}
```

### Adding Lifecycle Hooks

```typescript
// social-post/content-types/social-post/lifecycles.ts
export default {
  async beforeCreate(event) {
    // Before creating a post
    const { data } = event.params;
    // Modify data
  },
  
  async afterCreate(event) {
    // After post created
    const { result } = event;
    // Trigger notifications, etc.
  },
  
  async beforeUpdate(event) {
    // Before updating
  },
  
  async afterUpdate(event) {
    // After updating
  },
};
```

### Creating Custom Middleware

```typescript
// strapi/src/middlewares/audit-log.ts
export default (config, { strapi }) => {
  return async (ctx, next) => {
    await next();
    
    // Log request
    await strapi.service('api::audit-log.audit-log').log({
      action: `${ctx.method} ${ctx.path}`,
      user: ctx.state.user?.id,
      ipAddress: ctx.request.ip,
      userAgent: ctx.request.headers['user-agent'],
    });
  };
};
```

Register middleware in `config/middlewares.ts`.

## Best Practices

### 1. Error Handling

Always wrap async operations in try-catch:

```typescript
async publish(ctx) {
  try {
    const result = await strapi
      .service('api::social-post.social-post')
      .publish(ctx.params.id, ctx.state.user);
    return { data: result };
  } catch (error) {
    strapi.log.error('Publish failed:', error);
    ctx.throw(500, `Failed to publish: ${error.message}`);
  }
}
```

### 2. Input Validation

Validate input data:

```typescript
async create(ctx) {
  const { data } = ctx.request.body;
  
  if (!data.title || !data.content) {
    return ctx.badRequest('Title and content are required');
  }
  
  if (!data.platforms || data.platforms.length === 0) {
    return ctx.badRequest('At least one platform must be selected');
  }
  
  // Proceed with creation
}
```

### 3. Audit Logging

Log important actions:

```typescript
await strapi.service('api::audit-log.audit-log').log({
  action: 'social-post.publish',
  entityType: 'social-post',
  entityId: postId,
  user: userId,
  tenant: tenantId,
  metadata: { platforms: ['facebook', 'twitter'] },
});
```

### 4. Performance Optimization

#### Caching
```typescript
const cache = strapi.plugins.redis;
const cacheKey = `analytics:post:${postId}`;

// Check cache
let analytics = await cache.get(cacheKey);

if (!analytics) {
  // Fetch from API
  analytics = await fetchAnalytics(postId);
  
  // Cache for 15 minutes
  await cache.set(cacheKey, JSON.stringify(analytics), 'EX', 900);
}
```

#### Database Queries
```typescript
// Bad: N+1 queries
const posts = await strapi.entityService.findMany('api::social-post.social-post');
for (const post of posts) {
  post.campaign = await strapi.entityService.findOne('api::campaign.campaign', post.campaign.id);
}

// Good: Use populate
const posts = await strapi.entityService.findMany('api::social-post.social-post', {
  populate: ['campaign', 'author', 'tags'],
});
```

### 5. Security

- Never expose sensitive data (tokens, passwords)
- Implement rate limiting
- Validate and sanitize user input
- Use HTTPS in production
- Rotate API keys regularly
- Implement proper RBAC

## Common Customizations

### 1. Adding AI Content Suggestions

```typescript
// Add AI service
async generateContentSuggestions(topic) {
  // Call AI API (OpenAI, Claude, etc.)
  const response = await openai.createCompletion({
    model: 'gpt-4',
    prompt: `Generate social media post about: ${topic}`,
  });
  
  return response.choices[0].text;
}
```

### 2. Sentiment Analysis

```typescript
async analyzeSentiment(postId) {
  const post = await this.findOne(postId);
  const comments = await fetchCommentsFromPlatform(post);
  
  const sentiment = await sentimentAnalysisService.analyze(comments);
  
  await this.update(postId, {
    data: {
      sentimentAnalysis: sentiment,
    },
  });
}
```

### 3. Custom Analytics Metrics

```typescript
// Add custom metric
async calculateViralityScore(postId) {
  const analytics = await this.getAnalytics(postId);
  
  const viralityScore = (
    (analytics.shares * 2) +
    (analytics.comments * 1.5) +
    (analytics.likes * 1)
  ) / analytics.impressions * 100;
  
  return viralityScore;
}
```

### 4. Automated Posting Schedule

```typescript
// Implement ML-based optimal time prediction
async predictOptimalPostTime(tenantId, platform) {
  const historicalData = await this.getHistoricalPerformance(tenantId, platform);
  
  // ML model prediction
  const optimalTime = await mlModel.predict(historicalData);
  
  return optimalTime;
}
```

## Testing

### Unit Tests

```typescript
// __tests__/social-post.test.ts
import { setupStrapi, cleanupStrapi } from './helpers/strapi';

describe('Social Post Service', () => {
  beforeAll(async () => {
    await setupStrapi();
  });

  afterAll(async () => {
    await cleanupStrapi();
  });

  it('should create a post', async () => {
    const post = await strapi.service('api::social-post.social-post').create({
      data: {
        title: 'Test Post',
        content: '<p>Content</p>',
        postStatus: 'draft',
      },
    });

    expect(post).toBeDefined();
    expect(post.title).toBe('Test Post');
  });
});
```

### Integration Tests

Test API endpoints with supertest:

```typescript
import request from 'supertest';

describe('Social Posts API', () => {
  it('GET /social-posts', async () => {
    const response = await request(strapi.server.httpServer)
      .get('/api/social-posts')
      .set('Authorization', `Bearer ${jwt}`)
      .expect(200);

    expect(response.body.data).toBeDefined();
  });
});
```

## Conclusion

This implementation guide provides the foundation for building and extending the social media CMS. For specific questions or advanced customizations, refer to:

- Strapi Documentation: https://docs.strapi.io
- Project Architecture: ARCHITECTURE.md
- API Documentation: API_DOCUMENTATION.md
- Deployment Guide: DEPLOYMENT.md
