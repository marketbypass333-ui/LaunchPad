/**
 * Facebook Platform Service
 */

import axios from 'axios';

const FACEBOOK_API_VERSION = 'v18.0';
const FACEBOOK_API_BASE = `https://graph.facebook.com/${FACEBOOK_API_VERSION}`;

export default ({ strapi }) => ({
  /**
   * Publish content to Facebook Page
   */
  async publish(account, content) {
    const { accessToken, pageId } = account.accountMetadata;

    if (!pageId) {
      throw new Error('Facebook Page ID not found in account metadata');
    }

    try {
      let response;

      if (content.media && content.media.length > 0) {
        // Post with media
        if (content.media.length === 1) {
          // Single image or video
          response = await this.publishSingleMedia(pageId, accessToken, content);
        } else {
          // Multiple images (album)
          response = await this.publishAlbum(pageId, accessToken, content);
        }
      } else {
        // Text-only post
        response = await this.publishTextPost(pageId, accessToken, content);
      }

      return {
        postId: response.data.id || response.data.post_id,
        platform: 'facebook',
        publishedAt: new Date(),
        response: response.data,
      };
    } catch (error) {
      strapi.log.error('Facebook publish error:', error.response?.data || error.message);
      throw new Error(`Failed to publish to Facebook: ${error.response?.data?.error?.message || error.message}`);
    }
  },

  /**
   * Publish text-only post
   */
  async publishTextPost(pageId, accessToken, content) {
    return await axios.post(
      `${FACEBOOK_API_BASE}/${pageId}/feed`,
      {
        message: content.message,
        link: content.link,
        published: content.published,
      },
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      }
    );
  },

  /**
   * Publish single image or video
   */
  async publishSingleMedia(pageId, accessToken, content) {
    const media = content.media[0];

    if (media.type === 'video') {
      return await axios.post(
        `${FACEBOOK_API_BASE}/${pageId}/videos`,
        {
          description: content.message,
          file_url: media.url,
          published: content.published,
        },
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        }
      );
    } else {
      return await axios.post(
        `${FACEBOOK_API_BASE}/${pageId}/photos`,
        {
          message: content.message,
          url: media.url,
          published: content.published,
        },
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        }
      );
    }
  },

  /**
   * Publish multiple images as album
   */
  async publishAlbum(pageId, accessToken, content) {
    // Upload photos to album
    const photoIds = [];

    for (const media of content.media) {
      if (media.type === 'image') {
        const response = await axios.post(
          `${FACEBOOK_API_BASE}/${pageId}/photos`,
          {
            url: media.url,
            published: false,
          },
          {
            headers: {
              Authorization: `Bearer ${accessToken}`,
            },
          }
        );

        photoIds.push(response.data.id);
      }
    }

    // Create album post
    return await axios.post(
      `${FACEBOOK_API_BASE}/${pageId}/feed`,
      {
        message: content.message,
        attached_media: photoIds.map((id) => ({ media_fbid: id })),
        published: content.published,
      },
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      }
    );
  },

  /**
   * Get post analytics
   */
  async getPostAnalytics(account, postId) {
    const { accessToken } = account.accountMetadata;

    try {
      const response = await axios.get(`${FACEBOOK_API_BASE}/${postId}`, {
        params: {
          fields: 'insights.metric(post_impressions,post_engaged_users,post_clicks,post_reactions_by_type_total),shares',
          access_token: accessToken,
        },
      });

      const data = response.data;
      const insights = data.insights?.data || [];

      const impressions = insights.find((i) => i.name === 'post_impressions')?.values[0]?.value || 0;
      const engagedUsers = insights.find((i) => i.name === 'post_engaged_users')?.values[0]?.value || 0;
      const clicks = insights.find((i) => i.name === 'post_clicks')?.values[0]?.value || 0;
      const reactions = insights.find((i) => i.name === 'post_reactions_by_type_total')?.values[0]?.value || {};

      const totalReactions = Object.values(reactions).reduce((sum: number, count) => sum + (count as number), 0);

      return {
        impressions: BigInt(impressions),
        reach: BigInt(engagedUsers),
        likes: totalReactions,
        comments: 0, // Requires additional API call
        shares: data.shares?.count || 0,
        clicks: clicks,
        engagementRate: engagedUsers > 0 ? (totalReactions / engagedUsers) * 100 : 0,
      };
    } catch (error) {
      strapi.log.error('Failed to fetch Facebook analytics:', error.response?.data || error.message);
      throw new Error(`Failed to fetch analytics: ${error.message}`);
    }
  },

  /**
   * Delete a post
   */
  async deletePost(postId, accessToken) {
    try {
      await axios.delete(`${FACEBOOK_API_BASE}/${postId}`, {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      });

      return true;
    } catch (error) {
      strapi.log.error('Failed to delete Facebook post:', error.response?.data || error.message);
      throw new Error(`Failed to delete post: ${error.message}`);
    }
  },

  /**
   * Get user profile
   */
  async getUserProfile(accessToken) {
    try {
      // Get user info
      const userResponse = await axios.get(`${FACEBOOK_API_BASE}/me`, {
        params: {
          fields: 'id,name',
          access_token: accessToken,
        },
      });

      // Get pages
      const pagesResponse = await axios.get(`${FACEBOOK_API_BASE}/me/accounts`, {
        params: {
          access_token: accessToken,
        },
      });

      const pages = pagesResponse.data.data || [];

      return {
        id: userResponse.data.id,
        name: userResponse.data.name,
        username: userResponse.data.id,
        profileUrl: `https://facebook.com/${userResponse.data.id}`,
        profileImage: `https://graph.facebook.com/${userResponse.data.id}/picture?type=large`,
        pages: pages,
        pageId: pages[0]?.id,
        pageAccessToken: pages[0]?.access_token,
      };
    } catch (error) {
      strapi.log.error('Failed to get Facebook user profile:', error.response?.data || error.message);
      throw new Error(`Failed to get user profile: ${error.message}`);
    }
  },

  /**
   * Exchange short-lived token for long-lived token
   */
  async exchangeForLongLivedToken(shortLivedToken) {
    try {
      const response = await axios.get(`${FACEBOOK_API_BASE}/oauth/access_token`, {
        params: {
          grant_type: 'fb_exchange_token',
          client_id: process.env.FACEBOOK_CLIENT_ID,
          client_secret: process.env.FACEBOOK_CLIENT_SECRET,
          fb_exchange_token: shortLivedToken,
        },
      });

      return {
        accessToken: response.data.access_token,
        expiresIn: response.data.expires_in,
      };
    } catch (error) {
      strapi.log.error('Failed to exchange Facebook token:', error.response?.data || error.message);
      throw new Error(`Failed to exchange token: ${error.message}`);
    }
  },
});
