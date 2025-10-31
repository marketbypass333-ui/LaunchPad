/**
 * Twitter/X Platform Service
 */

import axios from 'axios';

const TWITTER_API_BASE = 'https://api.twitter.com/2';

export default ({ strapi }) => ({
  /**
   * Publish tweet to Twitter/X
   */
  async publish(account, content) {
    const { accessToken } = account;

    try {
      let response;

      if (content.media && content.media.length > 0) {
        // Upload media first
        const mediaIds = await this.uploadMedia(accessToken, content.media);

        // Create tweet with media
        response = await this.createTweet(accessToken, {
          text: content.text,
          media: { media_ids: mediaIds },
        });
      } else {
        // Text-only tweet
        response = await this.createTweet(accessToken, {
          text: content.text,
        });
      }

      return {
        postId: response.data.data.id,
        platform: 'twitter',
        publishedAt: new Date(),
        response: response.data,
      };
    } catch (error) {
      strapi.log.error('Twitter publish error:', error.response?.data || error.message);
      throw new Error(`Failed to publish to Twitter: ${error.response?.data?.detail || error.message}`);
    }
  },

  /**
   * Create a tweet
   */
  async createTweet(accessToken, tweetData) {
    return await axios.post(`${TWITTER_API_BASE}/tweets`, tweetData, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
    });
  },

  /**
   * Upload media to Twitter
   */
  async uploadMedia(accessToken, mediaFiles) {
    const mediaIds = [];

    for (const media of mediaFiles) {
      try {
        // Download media file
        const fileResponse = await axios.get(media.url, { responseType: 'arraybuffer' });
        const fileBuffer = Buffer.from(fileResponse.data);

        // Upload to Twitter
        // Note: Twitter media upload requires OAuth 1.0a, this is simplified
        const uploadResponse = await axios.post(
          'https://upload.twitter.com/1.1/media/upload.json',
          {
            media_data: fileBuffer.toString('base64'),
          },
          {
            headers: {
              Authorization: `Bearer ${accessToken}`,
              'Content-Type': 'application/x-www-form-urlencoded',
            },
          }
        );

        mediaIds.push(uploadResponse.data.media_id_string);
      } catch (error) {
        strapi.log.error('Failed to upload media to Twitter:', error.message);
        throw new Error(`Media upload failed: ${error.message}`);
      }
    }

    return mediaIds;
  },

  /**
   * Get tweet analytics
   */
  async getPostAnalytics(account, tweetId) {
    const { accessToken } = account;

    try {
      const response = await axios.get(`${TWITTER_API_BASE}/tweets/${tweetId}`, {
        params: {
          'tweet.fields': 'public_metrics,created_at',
        },
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      });

      const metrics = response.data.data.public_metrics;

      return {
        impressions: BigInt(metrics.impression_count || 0),
        reach: BigInt(metrics.impression_count || 0), // Twitter doesn't separate reach
        likes: metrics.like_count || 0,
        comments: metrics.reply_count || 0,
        shares: metrics.retweet_count || 0,
        clicks: metrics.url_link_clicks || 0,
        engagementRate:
          metrics.impression_count > 0
            ? ((metrics.like_count + metrics.reply_count + metrics.retweet_count) /
                metrics.impression_count) *
              100
            : 0,
      };
    } catch (error) {
      strapi.log.error('Failed to fetch Twitter analytics:', error.response?.data || error.message);
      throw new Error(`Failed to fetch analytics: ${error.message}`);
    }
  },

  /**
   * Delete a tweet
   */
  async deletePost(tweetId, accessToken) {
    try {
      await axios.delete(`${TWITTER_API_BASE}/tweets/${tweetId}`, {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      });

      return true;
    } catch (error) {
      strapi.log.error('Failed to delete tweet:', error.response?.data || error.message);
      throw new Error(`Failed to delete tweet: ${error.message}`);
    }
  },

  /**
   * Get user profile
   */
  async getUserProfile(accessToken) {
    try {
      const response = await axios.get(`${TWITTER_API_BASE}/users/me`, {
        params: {
          'user.fields': 'id,name,username,profile_image_url,public_metrics',
        },
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      });

      const user = response.data.data;

      return {
        id: user.id,
        name: user.name,
        username: user.username,
        profileUrl: `https://twitter.com/${user.username}`,
        profileImage: user.profile_image_url,
        followerCount: user.public_metrics?.followers_count || 0,
        followingCount: user.public_metrics?.following_count || 0,
      };
    } catch (error) {
      strapi.log.error('Failed to get Twitter user profile:', error.response?.data || error.message);
      throw new Error(`Failed to get user profile: ${error.message}`);
    }
  },

  /**
   * Search tweets
   */
  async searchTweets(accessToken, query, maxResults = 10) {
    try {
      const response = await axios.get(`${TWITTER_API_BASE}/tweets/search/recent`, {
        params: {
          query: query,
          max_results: maxResults,
          'tweet.fields': 'public_metrics,created_at,author_id',
        },
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      });

      return response.data.data || [];
    } catch (error) {
      strapi.log.error('Failed to search tweets:', error.response?.data || error.message);
      throw new Error(`Failed to search tweets: ${error.message}`);
    }
  },
});
