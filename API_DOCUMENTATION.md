# API Documentation - Social Media Content Management System

## Base URL
```
Development: http://localhost:1337/api
Production: https://yourdomain.com/api
```

## Authentication

All API requests require authentication using JWT tokens.

### Get JWT Token
```http
POST /auth/local
Content-Type: application/json

{
  "identifier": "user@example.com",
  "password": "password123"
}
```

Response:
```json
{
  "jwt": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "id": 1,
    "username": "user",
    "email": "user@example.com"
  }
}
```

### Using JWT Token
Include the token in the Authorization header:
```http
Authorization: Bearer <your-jwt-token>
```

## Social Posts

### List Posts
```http
GET /social-posts
Authorization: Bearer <token>
```

Query Parameters:
- `pagination[page]` - Page number (default: 1)
- `pagination[pageSize]` - Items per page (default: 25)
- `filters[postStatus][$eq]` - Filter by status
- `filters[campaign][id][$eq]` - Filter by campaign
- `sort` - Sort field (e.g., `createdAt:desc`)
- `populate` - Relations to populate

Example:
```http
GET /social-posts?filters[postStatus][$eq]=published&populate=*
```

Response:
```json
{
  "data": [
    {
      "id": 1,
      "attributes": {
        "title": "Summer Campaign Launch",
        "content": "<p>Exciting news...</p>",
        "postStatus": "published",
        "scheduledAt": "2025-11-01T10:00:00.000Z",
        "platforms": [
          {
            "platform": "facebook",
            "accountId": "123456"
          }
        ],
        "createdAt": "2025-10-31T12:00:00.000Z"
      }
    }
  ],
  "meta": {
    "pagination": {
      "page": 1,
      "pageSize": 25,
      "pageCount": 5,
      "total": 120
    }
  }
}
```

### Create Post
```http
POST /social-posts
Authorization: Bearer <token>
Content-Type: application/json

{
  "data": {
    "title": "New Post",
    "content": "<p>Post content</p>",
    "plainTextContent": "Post content",
    "platforms": [
      {
        "platform": "facebook",
        "accountId": "123456"
      },
      {
        "platform": "twitter",
        "accountId": "789012"
      }
    ],
    "postStatus": "draft",
    "campaign": 1,
    "tags": [1, 2, 3],
    "hashTags": ["marketing", "socialmedia"],
    "timezone": "America/New_York"
  }
}
```

### Update Post
```http
PUT /social-posts/:id
Authorization: Bearer <token>

{
  "data": {
    "title": "Updated Title",
    "postStatus": "scheduled"
  }
}
```

### Delete Post
```http
DELETE /social-posts/:id
Authorization: Bearer <token>
```

### Publish Post
Publish a post immediately to all configured platforms.

```http
POST /social-posts/:id/publish
Authorization: Bearer <token>
```

Response:
```json
{
  "data": {
    "success": [
      {
        "platform": "facebook",
        "result": {
          "postId": "123456_789012",
          "publishedAt": "2025-10-31T12:00:00.000Z"
        }
      }
    ],
    "failed": []
  }
}
```

### Schedule Post
Schedule a post for future publishing.

```http
POST /social-posts/:id/schedule
Authorization: Bearer <token>
Content-Type: application/json

{
  "scheduledAt": "2025-11-01T10:00:00.000Z",
  "timezone": "America/New_York"
}
```

### Preview Post
Generate platform-specific previews.

```http
GET /social-posts/:id/preview
Authorization: Bearer <token>
```

Response:
```json
{
  "data": {
    "facebook": {
      "message": "Post content...",
      "media": [...]
    },
    "twitter": {
      "text": "Post content... #hashtags",
      "media": [...]
    }
  }
}
```

### Duplicate Post
```http
POST /social-posts/:id/duplicate
Authorization: Bearer <token>
```

### Bulk Actions
Perform actions on multiple posts.

```http
POST /social-posts/bulk
Authorization: Bearer <token>
Content-Type: application/json

{
  "action": "delete",
  "ids": [1, 2, 3, 4, 5]
}
```

Actions: `delete`, `update`, `publish`, `archive`

### Get Optimal Posting Times
Get AI-suggested optimal posting times based on historical data.

```http
GET /social-posts/optimal-times?platform=facebook&timezone=UTC
Authorization: Bearer <token>
```

## Campaigns

### List Campaigns
```http
GET /campaigns
Authorization: Bearer <token>
```

### Create Campaign
```http
POST /campaigns
Authorization: Bearer <token>

{
  "data": {
    "name": "Summer Sale 2025",
    "description": "Q3 marketing campaign",
    "startDate": "2025-07-01",
    "endDate": "2025-09-30",
    "budget": 10000,
    "campaignStatus": "planning",
    "platforms": ["facebook", "instagram", "twitter"],
    "goals": {
      "targetImpressions": 1000000,
      "targetEngagement": 50000,
      "targetClicks": 25000
    },
    "team": [1, 2, 3],
    "tags": [1, 2]
  }
}
```

### Get Campaign Analytics
```http
GET /campaigns/:id/analytics
Authorization: Bearer <token>
```

Response:
```json
{
  "data": {
    "totalImpressions": 850000,
    "totalReach": 500000,
    "totalEngagements": 45000,
    "averageEngagementRate": 9.0,
    "platformBreakdown": {
      "facebook": {
        "impressions": 400000,
        "engagements": 20000
      },
      "instagram": {
        "impressions": 350000,
        "engagements": 18000
      },
      "twitter": {
        "impressions": 100000,
        "engagements": 7000
      }
    },
    "goalProgress": {
      "impressions": 85.0,
      "engagement": 90.0,
      "clicks": 72.0
    }
  }
}
```

### Duplicate Campaign
```http
POST /campaigns/:id/duplicate
Authorization: Bearer <token>
```

### Campaign Summary
Get overview of all campaigns.

```http
GET /campaigns/summary
Authorization: Bearer <token>
```

## Social Accounts

### List Connected Accounts
```http
GET /social-accounts
Authorization: Bearer <token>
```

### Connect Social Account
Initiate OAuth flow.

```http
POST /social-accounts/connect
Authorization: Bearer <token>
Content-Type: application/json

{
  "platform": "facebook",
  "redirectUri": "https://yourdomain.com/oauth/callback"
}
```

Response:
```json
{
  "authUrl": "https://www.facebook.com/v18.0/dialog/oauth?client_id=...",
  "state": "random_state_string"
}
```

### Disconnect Account
```http
DELETE /social-accounts/:id
Authorization: Bearer <token>
```

### Refresh Token
```http
POST /social-accounts/:id/refresh
Authorization: Bearer <token>
```

## Analytics

### Post Analytics
```http
GET /post-analytics?filters[socialPost][id][$eq]=1
Authorization: Bearer <token>
```

### Dashboard Analytics
Get aggregated analytics for dashboard.

```http
GET /analytics/dashboard?dateRange=30
Authorization: Bearer <token>
```

Response:
```json
{
  "data": {
    "totalPosts": 150,
    "totalImpressions": 2500000,
    "totalEngagements": 125000,
    "averageEngagementRate": 5.0,
    "platformBreakdown": {
      "facebook": {...},
      "instagram": {...},
      "twitter": {...}
    },
    "topPerformingPosts": [...]
  }
}
```

## Approval Workflows

### List Workflows
```http
GET /approval-workflows
Authorization: Bearer <token>
```

### Create Workflow
```http
POST /approval-workflows
Authorization: Bearer <token>

{
  "data": {
    "name": "Standard Approval",
    "stages": [
      {
        "name": "Content Review",
        "approvers": [2, 3],
        "required": 1
      },
      {
        "name": "Legal Review",
        "approvers": [4],
        "required": 1
      },
      {
        "name": "Final Approval",
        "approvers": [1],
        "required": 1
      }
    ],
    "isActive": true,
    "deadlineHours": 48
  }
}
```

### List Approval Requests
```http
GET /approval-requests?filters[status][$eq]=pending
Authorization: Bearer <token>
```

### Approve Request
```http
PUT /approval-requests/:id/approve
Authorization: Bearer <token>
Content-Type: application/json

{
  "comment": "Approved with minor suggestions"
}
```

### Reject Request
```http
PUT /approval-requests/:id/reject
Authorization: Bearer <token>
Content-Type: application/json

{
  "reason": "Content needs revision",
  "changesRequested": [
    "Update headline",
    "Add more imagery"
  ]
}
```

## Comments

### List Comments
```http
GET /post-comments?filters[socialPost][id][$eq]=1&sort=createdAt:desc
Authorization: Bearer <token>
```

### Create Comment
```http
POST /post-comments
Authorization: Bearer <token>

{
  "data": {
    "content": "Great post! Minor typo in line 3.",
    "socialPost": 1,
    "mentions": [2, 3],
    "isInternal": true
  }
}
```

## Audit Logs

### List Audit Logs
```http
GET /audit-logs?filters[action][$contains]=social-post&sort=createdAt:desc
Authorization: Bearer <token>
```

### Filter by Entity
```http
GET /audit-logs?filters[entityType][$eq]=social-post&filters[entityId][$eq]=1
Authorization: Bearer <token>
```

## Webhooks

### List Webhooks
```http
GET /webhook-subscriptions
Authorization: Bearer <token>
```

### Create Webhook
```http
POST /webhook-subscriptions
Authorization: Bearer <token>

{
  "data": {
    "name": "Post Published Webhook",
    "url": "https://yourapp.com/webhooks/post-published",
    "events": [
      "social-post.published",
      "social-post.failed"
    ],
    "secret": "webhook_secret_key",
    "isActive": true
  }
}
```

### Webhook Payload Example
```json
{
  "event": "social-post.published",
  "timestamp": "2025-10-31T12:00:00.000Z",
  "data": {
    "id": 1,
    "title": "Post Title",
    "postStatus": "published",
    "platforms": ["facebook", "twitter"],
    "externalIds": {
      "facebook": "123456_789012",
      "twitter": "1234567890"
    }
  },
  "signature": "sha256_hash_of_payload"
}
```

## Rate Limiting

API requests are rate-limited based on your plan:
- **Free Plan**: 100 requests per 15 minutes
- **Pro Plan**: 1000 requests per 15 minutes
- **Enterprise Plan**: 10000 requests per 15 minutes

Rate limit headers:
```
X-RateLimit-Limit: 100
X-RateLimit-Remaining: 95
X-RateLimit-Reset: 1698768000
```

## Error Responses

### 400 Bad Request
```json
{
  "error": {
    "status": 400,
    "name": "ValidationError",
    "message": "Invalid request data",
    "details": {
      "field": "title",
      "message": "Title is required"
    }
  }
}
```

### 401 Unauthorized
```json
{
  "error": {
    "status": 401,
    "name": "UnauthorizedError",
    "message": "Invalid or expired token"
  }
}
```

### 403 Forbidden
```json
{
  "error": {
    "status": 403,
    "name": "ForbiddenError",
    "message": "You don't have permission to access this resource"
  }
}
```

### 404 Not Found
```json
{
  "error": {
    "status": 404,
    "name": "NotFoundError",
    "message": "Resource not found"
  }
}
```

### 429 Too Many Requests
```json
{
  "error": {
    "status": 429,
    "name": "TooManyRequestsError",
    "message": "Rate limit exceeded"
  }
}
```

### 500 Internal Server Error
```json
{
  "error": {
    "status": 500,
    "name": "InternalServerError",
    "message": "An unexpected error occurred"
  }
}
```

## GraphQL API

GraphQL endpoint: `/graphql`

### Example Query
```graphql
query GetSocialPosts {
  socialPosts(
    filters: { postStatus: { eq: "published" } }
    pagination: { limit: 10 }
    sort: "createdAt:desc"
  ) {
    data {
      id
      attributes {
        title
        content
        postStatus
        scheduledAt
        publishedAt
        campaign {
          data {
            id
            attributes {
              name
            }
          }
        }
        postAnalytics {
          data {
            attributes {
              impressions
              engagementRate
            }
          }
        }
      }
    }
  }
}
```

### Example Mutation
```graphql
mutation CreateSocialPost($data: SocialPostInput!) {
  createSocialPost(data: $data) {
    data {
      id
      attributes {
        title
        postStatus
      }
    }
  }
}
```

## SDK Examples

### JavaScript/TypeScript
```typescript
import axios from 'axios';

const client = axios.create({
  baseURL: 'https://yourdomain.com/api',
  headers: {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json'
  }
});

// Create post
const createPost = async () => {
  const response = await client.post('/social-posts', {
    data: {
      title: 'New Post',
      content: '<p>Content</p>',
      platforms: [{ platform: 'facebook', accountId: '123' }]
    }
  });
  return response.data;
};

// Publish post
const publishPost = async (id) => {
  const response = await client.post(`/social-posts/${id}/publish`);
  return response.data;
};
```

### Python
```python
import requests

API_BASE = 'https://yourdomain.com/api'
headers = {
    'Authorization': f'Bearer {token}',
    'Content-Type': 'application/json'
}

# Create post
def create_post(data):
    response = requests.post(
        f'{API_BASE}/social-posts',
        json={'data': data},
        headers=headers
    )
    return response.json()

# Publish post
def publish_post(post_id):
    response = requests.post(
        f'{API_BASE}/social-posts/{post_id}/publish',
        headers=headers
    )
    return response.json()
```

## Webhooks Security

Verify webhook signatures:

```javascript
const crypto = require('crypto');

function verifyWebhookSignature(payload, signature, secret) {
  const hash = crypto
    .createHmac('sha256', secret)
    .update(JSON.stringify(payload))
    .digest('hex');
  
  return `sha256=${hash}` === signature;
}
```

## Support

For API support:
- Documentation: https://docs.yourdomain.com/api
- Status Page: https://status.yourdomain.com
- Support Email: api-support@yourdomain.com
