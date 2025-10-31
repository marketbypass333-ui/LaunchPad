/**
 * TikTok Platform Service
 */

import axios from 'axios';

const TIKTOK_API_BASE = 'https://open.tiktokapis.com/v2';

export default ({ strapi }) => ({
  async publish(account, content) {
    // TikTok publishing implementation
    throw new Error('TikTok publishing not yet implemented');
  },

  async getPostAnalytics(account, postId) {
    // TikTok analytics implementation
    throw new Error('TikTok analytics not yet implemented');
  },

  async deletePost(postId, accessToken) {
    throw new Error('TikTok post deletion not yet implemented');
  },

  async getUserProfile(accessToken) {
    try {
      const response = await axios.get(`${TIKTOK_API_BASE}/user/info`, {
        params: {
          fields: 'open_id,union_id,avatar_url,display_name',
        },
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      });

      const user = response.data.data.user;

      return {
        id: user.open_id,
        name: user.display_name,
        username: user.display_name,
        profileUrl: `https://tiktok.com/@${user.display_name}`,
        profileImage: user.avatar_url,
      };
    } catch (error) {
      throw new Error(`Failed to get TikTok profile: ${error.message}`);
    }
  },
});
