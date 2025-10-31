/**
 * Instagram Platform Service
 * Uses Facebook Graph API for Instagram Business accounts
 */

import axios from 'axios';

const GRAPH_API_VERSION = 'v18.0';
const GRAPH_API_BASE = `https://graph.facebook.com/${GRAPH_API_VERSION}`;

export default ({ strapi }) => ({
  /**
   * Publish content to Instagram
   */
  async publish(account, content) {
    const { accessToken, businessAccountId } = account.accountMetadata;

    if (!businessAccountId) {
      throw new Error('Instagram Business Account ID not found');
    }

    try {
      let containerId;

      if (content.media && content.media.length > 0) {
        if (content.media.length === 1) {
          // Single image or video
          containerId = await this.createMediaContainer(
            businessAccountId,
            accessToken,
            content.media[0],
            content.caption
          );
        } else {
          // Carousel (multiple images)
          containerId = await this.createCarouselContainer(
            businessAccountId,
            accessToken,
            content.media,
            content.caption
          );
        }
      } else {
        throw new Error('Instagram posts require at least one image or video');
      }

      // Publish the container
      const response = await axios.post(
        `${GRAPH_API_BASE}/${businessAccountId}/media_publish`,
        {
          creation_id: containerId,
        },
        {
          params: {
            access_token: accessToken,
          },
        }
      );

      return {
        postId: response.data.id,
        platform: 'instagram',
        publishedAt: new Date(),
        response: response.data,
      };
    } catch (error) {
      strapi.log.error('Instagram publish error:', error.response?.data || error.message);
      throw new Error(
        `Failed to publish to Instagram: ${error.response?.data?.error?.message || error.message}`
      );
    }
  },

  /**
   * Create single media container
   */
  async createMediaContainer(accountId, accessToken, media, caption) {
    const params = {
      access_token: accessToken,
      caption: caption,
    };

    if (media.type === 'video') {
      params.media_type = 'VIDEO';
      params.video_url = media.url;
    } else {
      params.image_url = media.url;
    }

    const response = await axios.post(`${GRAPH_API_BASE}/${accountId}/media`, null, {
      params,
    });

    return response.data.id;
  },

  /**
   * Create carousel container
   */
  async createCarouselContainer(accountId, accessToken, mediaFiles, caption) {
    const children = [];

    // Create containers for each media item
    for (const media of mediaFiles) {
      const response = await axios.post(
        `${GRAPH_API_BASE}/${accountId}/media`,
        null,
        {
          params: {
            access_token: accessToken,
            image_url: media.url,
            is_carousel_item: true,
          },
        }
      );

      children.push(response.data.id);
    }

    // Create carousel container
    const response = await axios.post(
      `${GRAPH_API_BASE}/${accountId}/media`,
      null,
      {
        params: {
          access_token: accessToken,
          media_type: 'CAROUSEL',
          children: children.join(','),
          caption: caption,
        },
      }
    );

    return response.data.id;
  },

  /**
   * Get post analytics
   */
  async getPostAnalytics(account, postId) {
    const { accessToken } = account.accountMetadata;

    try {
      const response = await axios.get(`${GRAPH_API_BASE}/${postId}/insights`, {
        params: {
          metric: 'impressions,reach,likes,comments,saves,shares',
          access_token: accessToken,
        },
      });

      const insights = response.data.data;

      const getMetricValue = (name) => {
        const metric = insights.find((i) => i.name === name);
        return metric?.values[0]?.value || 0;
      };

      const impressions = getMetricValue('impressions');
      const reach = getMetricValue('reach');
      const likes = getMetricValue('likes');
      const comments = getMetricValue('comments');
      const saves = getMetricValue('saves');
      const shares = getMetricValue('shares');

      return {
        impressions: BigInt(impressions),
        reach: BigInt(reach),
        likes: likes,
        comments: comments,
        saves: saves,
        shares: shares,
        engagementRate: reach > 0 ? ((likes + comments + saves + shares) / reach) * 100 : 0,
      };
    } catch (error) {
      strapi.log.error('Failed to fetch Instagram analytics:', error.response?.data || error.message);
      throw new Error(`Failed to fetch analytics: ${error.message}`);
    }
  },

  /**
   * Delete a post
   */
  async deletePost(postId, accessToken) {
    try {
      await axios.delete(`${GRAPH_API_BASE}/${postId}`, {
        params: {
          access_token: accessToken,
        },
      });

      return true;
    } catch (error) {
      strapi.log.error('Failed to delete Instagram post:', error.response?.data || error.message);
      throw new Error(`Failed to delete post: ${error.message}`);
    }
  },

  /**
   * Get user profile
   */
  async getUserProfile(accessToken) {
    try {
      // Get connected Instagram Business accounts
      const response = await axios.get(`${GRAPH_API_BASE}/me/accounts`, {
        params: {
          fields: 'instagram_business_account',
          access_token: accessToken,
        },
      });

      const pages = response.data.data;
      const igAccounts = pages
        .filter((page) => page.instagram_business_account)
        .map((page) => page.instagram_business_account);

      if (igAccounts.length === 0) {
        throw new Error('No Instagram Business account found');
      }

      const igAccountId = igAccounts[0].id;

      // Get Instagram account details
      const igResponse = await axios.get(`${GRAPH_API_BASE}/${igAccountId}`, {
        params: {
          fields: 'id,username,name,profile_picture_url,followers_count,follows_count,media_count',
          access_token: accessToken,
        },
      });

      const igAccount = igResponse.data;

      return {
        id: igAccount.id,
        name: igAccount.name || igAccount.username,
        username: igAccount.username,
        profileUrl: `https://instagram.com/${igAccount.username}`,
        profileImage: igAccount.profile_picture_url,
        followerCount: igAccount.followers_count || 0,
        followingCount: igAccount.follows_count || 0,
        postsCount: igAccount.media_count || 0,
        businessAccountId: igAccount.id,
      };
    } catch (error) {
      strapi.log.error('Failed to get Instagram user profile:', error.response?.data || error.message);
      throw new Error(`Failed to get user profile: ${error.message}`);
    }
  },
});
