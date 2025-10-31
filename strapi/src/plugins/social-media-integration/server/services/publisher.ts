/**
 * Publisher Service - Publishes content to social media platforms
 */

export default ({ strapi }) => ({
  /**
   * Initialize the publisher service
   */
  async initialize() {
    strapi.log.info('Publisher service initialized');
  },

  /**
   * Publish a post to all configured platforms
   */
  async publishToAllPlatforms(post) {
    const results = {
      success: [],
      failed: [],
    };

    if (!post.platforms || post.platforms.length === 0) {
      throw new Error('No platforms configured for this post');
    }

    for (const platformConfig of post.platforms) {
      try {
        const result = await this.publishToPlatform(post, platformConfig);
        results.success.push({ platform: platformConfig.platform, result });
      } catch (error) {
        strapi.log.error(`Failed to publish to ${platformConfig.platform}:`, error);
        results.failed.push({
          platform: platformConfig.platform,
          error: error.message,
        });
      }
    }

    // Update post status
    const finalStatus = results.failed.length === 0 ? 'published' : 'failed';
    const publishedAt = results.success.length > 0 ? new Date() : null;

    await strapi.entityService.update('api::social-post.social-post', post.id, {
      data: {
        postStatus: finalStatus,
        publishedAt,
        publishingErrors: results.failed,
        externalIds: results.success.reduce((acc, r) => {
          acc[r.platform] = r.result.postId;
          return acc;
        }, {}),
      },
    });

    return results;
  },

  /**
   * Publish to a specific platform
   */
  async publishToPlatform(post, platformConfig) {
    const { platform, accountId, customizations } = platformConfig;

    // Get social account
    const socialAccount = await strapi.entityService.findMany('api::social-account.social-account', {
      filters: {
        accountId,
        platform,
        isActive: true,
      },
      limit: 1,
    });

    if (!socialAccount || socialAccount.length === 0) {
      throw new Error(`Social account not found or inactive: ${accountId} on ${platform}`);
    }

    const account = socialAccount[0];

    // Check token expiration
    if (account.tokenExpiresAt && new Date(account.tokenExpiresAt) < new Date()) {
      throw new Error(`Access token expired for account: ${accountId}`);
    }

    // Get platform service
    const platformService = strapi.plugin('social-media-integration').service(platform);

    if (!platformService) {
      throw new Error(`Platform service not found: ${platform}`);
    }

    // Format content for platform
    const formattedContent = await strapi
      .plugin('social-media-integration')
      .service('formatter')
      .formatForPlatform(post, platform, customizations);

    // Publish to platform
    const result = await platformService.publish(account, formattedContent);

    // Log the publication
    await strapi.service('api::audit-log.audit-log').log({
      action: 'social-post.publish',
      entityType: 'social-post',
      entityId: post.id,
      metadata: {
        platform,
        accountId,
        externalId: result.postId,
      },
    });

    // Start analytics collection
    await strapi
      .plugin('social-media-integration')
      .service('analytics')
      .startCollecting(post.id, platform, result.postId);

    return result;
  },

  /**
   * Retry failed publication
   */
  async retryPublication(postId) {
    const post = await strapi.entityService.findOne('api::social-post.social-post', postId, {
      populate: ['platforms'],
    });

    if (!post) {
      throw new Error('Post not found');
    }

    if (post.postStatus !== 'failed') {
      throw new Error('Only failed posts can be retried');
    }

    // Reset status and retry
    await strapi.entityService.update('api::social-post.social-post', postId, {
      data: {
        postStatus: 'publishing',
        publishingErrors: [],
      },
    });

    return await this.publishToAllPlatforms(post);
  },

  /**
   * Unpublish/delete a post from platforms
   */
  async unpublishPost(postId) {
    const post = await strapi.entityService.findOne('api::social-post.social-post', postId);

    if (!post || !post.externalIds) {
      throw new Error('Post not found or not published');
    }

    const results = {
      success: [],
      failed: [],
    };

    for (const [platform, externalId] of Object.entries(post.externalIds)) {
      try {
        const platformService = strapi.plugin('social-media-integration').service(platform);

        if (platformService && platformService.deletePost) {
          await platformService.deletePost(externalId);
          results.success.push(platform);
        }
      } catch (error) {
        strapi.log.error(`Failed to delete post from ${platform}:`, error);
        results.failed.push({ platform, error: error.message });
      }
    }

    // Update post status
    if (results.success.length > 0) {
      await strapi.entityService.update('api::social-post.social-post', postId, {
        data: {
          postStatus: 'archived',
        },
      });
    }

    return results;
  },
});
