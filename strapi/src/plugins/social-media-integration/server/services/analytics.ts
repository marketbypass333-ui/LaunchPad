/**
 * Analytics Service - Collects and processes social media analytics
 */

export default ({ strapi }) => ({
  /**
   * Start collecting analytics for a published post
   */
  async startCollecting(postId, platform, externalId) {
    // Create or update post analytics entry
    const existingAnalytics = await strapi.entityService.findMany('api::post-analytics.post-analytics', {
      filters: {
        socialPost: postId,
        platform: platform,
      },
      limit: 1,
    });

    let analytics;

    if (existingAnalytics.length > 0) {
      analytics = await strapi.entityService.update(
        'api::post-analytics.post-analytics',
        existingAnalytics[0].id,
        {
          data: {
            externalAnalyticsId: externalId,
            dataCollectionStatus: 'collecting',
            lastUpdated: new Date(),
          },
        }
      );
    } else {
      analytics = await strapi.entityService.create('api::post-analytics.post-analytics', {
        data: {
          socialPost: postId,
          platform: platform,
          externalAnalyticsId: externalId,
          dataCollectionStatus: 'collecting',
          lastUpdated: new Date(),
        },
      });
    }

    // Queue initial analytics fetch (after 1 hour)
    setTimeout(async () => {
      await this.fetchAnalytics(postId, platform);
    }, 3600000); // 1 hour

    return analytics;
  },

  /**
   * Fetch analytics from social platform
   */
  async fetchAnalytics(postId, platform) {
    try {
      const post = await strapi.entityService.findOne('api::social-post.social-post', postId, {
        populate: ['postAnalytics'],
      });

      if (!post || !post.externalIds || !post.externalIds[platform]) {
        throw new Error('Post not found or not published on platform');
      }

      const externalId = post.externalIds[platform];

      // Get social account
      const accounts = await strapi.entityService.findMany('api::social-account.social-account', {
        filters: {
          platform: platform,
          isActive: true,
        },
        limit: 1,
      });

      if (accounts.length === 0) {
        throw new Error(`No active social account found for platform: ${platform}`);
      }

      const account = accounts[0];

      // Get platform service
      const platformService = strapi.plugin('social-media-integration').service(platform);

      if (!platformService || !platformService.getPostAnalytics) {
        throw new Error(`Platform service does not support analytics: ${platform}`);
      }

      // Fetch analytics from platform
      const analyticsData = await platformService.getPostAnalytics(account, externalId);

      // Update analytics in database
      const analytics = post.postAnalytics?.find((a) => a.platform === platform);

      if (analytics) {
        await strapi.entityService.update('api::post-analytics.post-analytics', analytics.id, {
          data: {
            ...analyticsData,
            lastUpdated: new Date(),
            dataCollectionStatus: 'completed',
          },
        });
      }

      return analyticsData;
    } catch (error) {
      strapi.log.error(`Failed to fetch analytics for post ${postId} on ${platform}:`, error);

      // Mark as error
      const analytics = await strapi.entityService.findMany('api::post-analytics.post-analytics', {
        filters: {
          socialPost: postId,
          platform: platform,
        },
        limit: 1,
      });

      if (analytics.length > 0) {
        await strapi.entityService.update('api::post-analytics.post-analytics', analytics[0].id, {
          data: {
            dataCollectionStatus: 'error',
            lastUpdated: new Date(),
          },
        });
      }

      throw error;
    }
  },

  /**
   * Batch fetch analytics for multiple posts
   */
  async batchFetchAnalytics(postIds, platform) {
    const results = {
      success: [],
      failed: [],
    };

    for (const postId of postIds) {
      try {
        await this.fetchAnalytics(postId, platform);
        results.success.push(postId);
      } catch (error) {
        results.failed.push({ postId, error: error.message });
      }
    }

    return results;
  },

  /**
   * Schedule periodic analytics refresh
   */
  async schedulePeriodicRefresh() {
    // Fetch analytics for all published posts (last 30 days)
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const posts = await strapi.entityService.findMany('api::social-post.social-post', {
      filters: {
        postStatus: 'published',
        publishedAt: {
          $gte: thirtyDaysAgo,
        },
      },
      populate: ['postAnalytics'],
    });

    strapi.log.info(`Refreshing analytics for ${posts.length} posts`);

    for (const post of posts) {
      for (const platform of Object.keys(post.externalIds || {})) {
        try {
          await this.fetchAnalytics(post.id, platform);
        } catch (error) {
          strapi.log.error(`Failed to refresh analytics for post ${post.id}:`, error);
        }
      }

      // Add delay to avoid rate limiting
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
  },

  /**
   * Calculate engagement metrics
   */
  calculateEngagementMetrics(analytics) {
    const { impressions, reach, likes, comments, shares, clicks } = analytics;

    const totalEngagements = (likes || 0) + (comments || 0) + (shares || 0);
    const engagementRate = reach > 0 ? (totalEngagements / reach) * 100 : 0;
    const clickThroughRate = impressions > 0 ? ((clicks || 0) / impressions) * 100 : 0;

    return {
      totalEngagements,
      engagementRate: parseFloat(engagementRate.toFixed(2)),
      clickThroughRate: parseFloat(clickThroughRate.toFixed(2)),
    };
  },

  /**
   * Get analytics summary for dashboard
   */
  async getAnalyticsSummary(tenantId, dateRange = { days: 30 }) {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - dateRange.days);

    const posts = await strapi.entityService.findMany('api::social-post.social-post', {
      filters: {
        tenant: tenantId,
        publishedAt: {
          $gte: startDate,
        },
        postStatus: 'published',
      },
      populate: ['postAnalytics'],
    });

    const summary = {
      totalPosts: posts.length,
      totalImpressions: 0,
      totalReach: 0,
      totalEngagements: 0,
      totalClicks: 0,
      averageEngagementRate: 0,
      platformBreakdown: {},
    };

    let totalEngagementRate = 0;
    let postsWithEngagement = 0;

    for (const post of posts) {
      if (post.postAnalytics && post.postAnalytics.length > 0) {
        for (const analytics of post.postAnalytics) {
          summary.totalImpressions += Number(analytics.impressions) || 0;
          summary.totalReach += Number(analytics.reach) || 0;
          summary.totalEngagements +=
            (analytics.likes || 0) + (analytics.comments || 0) + (analytics.shares || 0);
          summary.totalClicks += analytics.clicks || 0;

          if (analytics.engagementRate) {
            totalEngagementRate += analytics.engagementRate;
            postsWithEngagement++;
          }

          // Platform breakdown
          const platform = analytics.platform;
          if (!summary.platformBreakdown[platform]) {
            summary.platformBreakdown[platform] = {
              posts: 0,
              impressions: 0,
              engagements: 0,
            };
          }

          summary.platformBreakdown[platform].posts++;
          summary.platformBreakdown[platform].impressions += Number(analytics.impressions) || 0;
          summary.platformBreakdown[platform].engagements +=
            (analytics.likes || 0) + (analytics.comments || 0) + (analytics.shares || 0);
        }
      }
    }

    summary.averageEngagementRate =
      postsWithEngagement > 0
        ? parseFloat((totalEngagementRate / postsWithEngagement).toFixed(2))
        : 0;

    return summary;
  },
});
