/**
 * OAuth Service - Handles OAuth authentication for social platforms
 */

import axios from 'axios';

export default ({ strapi }) => ({
  /**
   * Initiate OAuth flow for a platform
   */
  async initiateOAuthFlow(platform, redirectUri, state) {
    const config = this.getPlatformOAuthConfig(platform);

    if (!config) {
      throw new Error(`OAuth configuration not found for platform: ${platform}`);
    }

    const params = new URLSearchParams({
      client_id: config.clientId,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: config.scope,
      state: state,
    });

    // Platform-specific OAuth URL construction
    const authUrl = `${config.authorizationUrl}?${params.toString()}`;

    return {
      authUrl,
      state,
    };
  },

  /**
   * Exchange authorization code for access token
   */
  async exchangeCodeForToken(platform, code, redirectUri) {
    const config = this.getPlatformOAuthConfig(platform);

    if (!config) {
      throw new Error(`OAuth configuration not found for platform: ${platform}`);
    }

    try {
      const response = await axios.post(
        config.tokenUrl,
        {
          client_id: config.clientId,
          client_secret: config.clientSecret,
          code: code,
          redirect_uri: redirectUri,
          grant_type: 'authorization_code',
        },
        {
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
          },
        }
      );

      return {
        accessToken: response.data.access_token,
        refreshToken: response.data.refresh_token,
        expiresIn: response.data.expires_in,
        tokenType: response.data.token_type,
      };
    } catch (error) {
      strapi.log.error(`Failed to exchange code for token on ${platform}:`, error);
      throw new Error(`Token exchange failed: ${error.message}`);
    }
  },

  /**
   * Refresh an expired access token
   */
  async refreshAccessToken(platform, refreshToken) {
    const config = this.getPlatformOAuthConfig(platform);

    if (!config) {
      throw new Error(`OAuth configuration not found for platform: ${platform}`);
    }

    try {
      const response = await axios.post(
        config.tokenUrl,
        {
          client_id: config.clientId,
          client_secret: config.clientSecret,
          refresh_token: refreshToken,
          grant_type: 'refresh_token',
        },
        {
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
          },
        }
      );

      return {
        accessToken: response.data.access_token,
        refreshToken: response.data.refresh_token || refreshToken,
        expiresIn: response.data.expires_in,
        tokenType: response.data.token_type,
      };
    } catch (error) {
      strapi.log.error(`Failed to refresh token on ${platform}:`, error);
      throw new Error(`Token refresh failed: ${error.message}`);
    }
  },

  /**
   * Get user profile information from platform
   */
  async getUserProfile(platform, accessToken) {
    const platformService = strapi.plugin('social-media-integration').service(platform);

    if (!platformService || !platformService.getUserProfile) {
      throw new Error(`Platform service not found: ${platform}`);
    }

    return await platformService.getUserProfile(accessToken);
  },

  /**
   * Verify and store social account credentials
   */
  async storeSocialAccount(platform, tokenData, userId, tenantId) {
    // Get user profile to verify token
    const profile = await this.getUserProfile(platform, tokenData.accessToken);

    // Calculate token expiration
    const expiresAt = tokenData.expiresIn
      ? new Date(Date.now() + tokenData.expiresIn * 1000)
      : null;

    // Check if account already exists
    const existingAccounts = await strapi.entityService.findMany('api::social-account.social-account', {
      filters: {
        accountId: profile.id,
        platform: platform,
      },
    });

    let account;

    if (existingAccounts.length > 0) {
      // Update existing account
      account = await strapi.entityService.update(
        'api::social-account.social-account',
        existingAccounts[0].id,
        {
          data: {
            accessToken: tokenData.accessToken,
            refreshToken: tokenData.refreshToken,
            tokenExpiresAt: expiresAt,
            accountMetadata: profile,
            isActive: true,
            lastSyncedAt: new Date(),
            syncStatus: 'success',
          },
        }
      );
    } else {
      // Create new account
      account = await strapi.entityService.create('api::social-account.social-account', {
        data: {
          platform: platform,
          accountId: profile.id,
          accountName: profile.name,
          username: profile.username,
          profileUrl: profile.profileUrl,
          profileImage: profile.profileImage,
          accessToken: tokenData.accessToken,
          refreshToken: tokenData.refreshToken,
          tokenExpiresAt: expiresAt,
          accountMetadata: profile,
          isActive: true,
          connectedBy: userId,
          tenant: tenantId,
          lastSyncedAt: new Date(),
          syncStatus: 'success',
          followerCount: profile.followerCount || 0,
          followingCount: profile.followingCount || 0,
        },
      });
    }

    // Log the connection
    await strapi.service('api::audit-log.audit-log').log({
      action: 'social-account.connect',
      entityType: 'social-account',
      entityId: account.id,
      user: userId,
      tenant: tenantId,
      metadata: {
        platform,
        accountId: profile.id,
        accountName: profile.name,
      },
    });

    return account;
  },

  /**
   * Get platform OAuth configuration from environment
   */
  getPlatformOAuthConfig(platform) {
    const configs = {
      facebook: {
        clientId: process.env.FACEBOOK_CLIENT_ID,
        clientSecret: process.env.FACEBOOK_CLIENT_SECRET,
        authorizationUrl: 'https://www.facebook.com/v18.0/dialog/oauth',
        tokenUrl: 'https://graph.facebook.com/v18.0/oauth/access_token',
        scope: 'pages_manage_posts,pages_read_engagement,pages_show_list,instagram_basic,instagram_content_publish',
      },
      instagram: {
        // Instagram uses Facebook OAuth
        clientId: process.env.FACEBOOK_CLIENT_ID,
        clientSecret: process.env.FACEBOOK_CLIENT_SECRET,
        authorizationUrl: 'https://www.facebook.com/v18.0/dialog/oauth',
        tokenUrl: 'https://graph.facebook.com/v18.0/oauth/access_token',
        scope: 'instagram_basic,instagram_content_publish,instagram_manage_comments,instagram_manage_insights',
      },
      twitter: {
        clientId: process.env.TWITTER_CLIENT_ID,
        clientSecret: process.env.TWITTER_CLIENT_SECRET,
        authorizationUrl: 'https://twitter.com/i/oauth2/authorize',
        tokenUrl: 'https://api.twitter.com/2/oauth2/token',
        scope: 'tweet.read tweet.write users.read offline.access',
      },
      linkedin: {
        clientId: process.env.LINKEDIN_CLIENT_ID,
        clientSecret: process.env.LINKEDIN_CLIENT_SECRET,
        authorizationUrl: 'https://www.linkedin.com/oauth/v2/authorization',
        tokenUrl: 'https://www.linkedin.com/oauth/v2/accessToken',
        scope: 'w_member_social r_liteprofile r_organization_social',
      },
      tiktok: {
        clientId: process.env.TIKTOK_CLIENT_KEY,
        clientSecret: process.env.TIKTOK_CLIENT_SECRET,
        authorizationUrl: 'https://www.tiktok.com/v2/auth/authorize',
        tokenUrl: 'https://open.tiktokapis.com/v2/oauth/token',
        scope: 'video.upload,video.publish,user.info.basic',
      },
    };

    return configs[platform];
  },

  /**
   * Revoke access token
   */
  async revokeAccess(accountId) {
    const account = await strapi.entityService.findOne('api::social-account.social-account', accountId);

    if (!account) {
      throw new Error('Social account not found');
    }

    // Mark account as inactive
    await strapi.entityService.update('api::social-account.social-account', accountId, {
      data: {
        isActive: false,
      },
    });

    // Log the revocation
    await strapi.service('api::audit-log.audit-log').log({
      action: 'social-account.revoke',
      entityType: 'social-account',
      entityId: accountId,
      metadata: {
        platform: account.platform,
        accountId: account.accountId,
      },
    });

    return true;
  },
});
