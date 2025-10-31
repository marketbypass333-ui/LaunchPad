/**
 * LinkedIn Platform Service
 */

import axios from 'axios';

const LINKEDIN_API_BASE = 'https://api.linkedin.com/v2';

export default ({ strapi }) => ({
  async publish(account, content) {
    // LinkedIn publishing implementation
    throw new Error('LinkedIn publishing not yet implemented');
  },

  async getPostAnalytics(account, postId) {
    // LinkedIn analytics implementation
    throw new Error('LinkedIn analytics not yet implemented');
  },

  async deletePost(postId, accessToken) {
    throw new Error('LinkedIn post deletion not yet implemented');
  },

  async getUserProfile(accessToken) {
    try {
      const response = await axios.get(`${LINKEDIN_API_BASE}/me`, {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      });

      return {
        id: response.data.id,
        name: `${response.data.localizedFirstName} ${response.data.localizedLastName}`,
        username: response.data.id,
        profileUrl: `https://linkedin.com/in/${response.data.vanityName || response.data.id}`,
      };
    } catch (error) {
      throw new Error(`Failed to get LinkedIn profile: ${error.message}`);
    }
  },
});
