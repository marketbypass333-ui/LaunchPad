/**
 * campaign service
 */

import { factories } from '@strapi/strapi';

export default factories.createCoreService('api::campaign.campaign', ({ strapi }) => ({
  // Find campaigns
  async find(params) {
    const results = await strapi.entityService.findMany('api::campaign.campaign', {
      ...params,
      populate: {
        socialPosts: true,
        team: true,
        owner: true,
        tags: true,
        campaignAnalytics: true,
        tenant: true,
        thumbnail: true,
      },
    });

    const pagination = {};

    return { results, pagination };
  },

  // Get campaign analytics
  async getAnalytics(campaignId) {
    const campaign = await strapi.entityService.findOne('api::campaign.campaign', campaignId, {
      populate: {
        socialPosts: {
          populate: ['postAnalytics'],
        },
        campaignAnalytics: true,
      },
    });

    if (!campaign) {
      throw new Error('Campaign not found');
    }

    // If analytics don't exist or are outdated, recalculate
    const shouldRecalculate =
      !campaign.campaignAnalytics ||
      new Date() - new Date(campaign.campaignAnalytics.lastCalculatedAt) > 3600000; // 1 hour

    if (shouldRecalculate) {
      return await this.calculateAnalytics(campaignId);
    }

    return campaign.campaignAnalytics;
  },

  // Calculate campaign analytics
  async calculateAnalytics(campaignId) {
    const campaign = await strapi.entityService.findOne('api::campaign.campaign', campaignId, {
      populate: {
        socialPosts: {
          populate: ['postAnalytics'],
        },
      },
    });

    if (!campaign || !campaign.socialPosts) {
      throw new Error('Campaign not found or has no posts');
    }

    // Aggregate analytics from all posts
    let totalImpressions = 0;
    let totalReach = 0;
    let totalEngagements = 0;
    let totalClicks = 0;
    let totalShares = 0;
    let totalComments = 0;
    let totalLikes = 0;
    let bestPost = null;
    let bestEngagementRate = 0;

    const platformBreakdown = {};
    const posts = campaign.socialPosts;

    for (const post of posts) {
      if (post.postAnalytics) {
        const analytics = post.postAnalytics;

        totalImpressions += Number(analytics.impressions) || 0;
        totalReach += Number(analytics.reach) || 0;
        totalEngagements += (analytics.likes + analytics.comments + analytics.shares) || 0;
        totalClicks += analytics.clicks || 0;
        totalShares += analytics.shares || 0;
        totalComments += analytics.comments || 0;
        totalLikes += analytics.likes || 0;

        // Track best performing post
        if (analytics.engagementRate > bestEngagementRate) {
          bestEngagementRate = analytics.engagementRate;
          bestPost = post.id;
        }

        // Platform breakdown
        const platform = analytics.platform;
        if (!platformBreakdown[platform]) {
          platformBreakdown[platform] = {
            impressions: 0,
            reach: 0,
            engagements: 0,
            clicks: 0,
          };
        }

        platformBreakdown[platform].impressions += Number(analytics.impressions) || 0;
        platformBreakdown[platform].reach += Number(analytics.reach) || 0;
        platformBreakdown[platform].engagements +=
          (analytics.likes + analytics.comments + analytics.shares) || 0;
        platformBreakdown[platform].clicks += analytics.clicks || 0;
      }
    }

    const averageEngagementRate = totalReach > 0 ? (totalEngagements / totalReach) * 100 : 0;
    const averageClickThroughRate = totalImpressions > 0 ? (totalClicks / totalImpressions) * 100 : 0;

    // Calculate goal progress
    const goalProgress = {
      impressions: campaign.goals?.targetImpressions
        ? (totalImpressions / campaign.goals.targetImpressions) * 100
        : 0,
      engagement: campaign.goals?.targetEngagement
        ? (totalEngagements / campaign.goals.targetEngagement) * 100
        : 0,
      clicks: campaign.goals?.targetClicks ? (totalClicks / campaign.goals.targetClicks) * 100 : 0,
    };

    // Update or create campaign analytics
    const analyticsData = {
      campaign: campaignId,
      totalImpressions,
      totalReach,
      totalEngagements,
      totalClicks,
      totalShares,
      totalComments,
      totalLikes,
      averageEngagementRate: parseFloat(averageEngagementRate.toFixed(2)),
      averageClickThroughRate: parseFloat(averageClickThroughRate.toFixed(2)),
      bestPerformingPost: bestPost,
      platformBreakdown,
      goalProgress,
      lastCalculatedAt: new Date(),
      calculationStatus: 'completed',
    };

    if (campaign.campaignAnalytics?.id) {
      return await strapi.entityService.update(
        'api::campaign-analytics.campaign-analytics',
        campaign.campaignAnalytics.id,
        { data: analyticsData }
      );
    } else {
      return await strapi.entityService.create('api::campaign-analytics.campaign-analytics', {
        data: analyticsData,
      });
    }
  },

  // Duplicate a campaign
  async duplicate(campaignId, user) {
    const campaign = await strapi.entityService.findOne('api::campaign.campaign', campaignId, {
      populate: ['socialPosts', 'team', 'tags', 'thumbnail'],
    });

    if (!campaign) {
      throw new Error('Campaign not found');
    }

    const duplicatedData = {
      name: `${campaign.name} (Copy)`,
      description: campaign.description,
      startDate: campaign.startDate,
      endDate: campaign.endDate,
      budget: campaign.budget,
      campaignStatus: 'planning',
      owner: user.id,
      team: campaign.team?.map((member) => member.id),
      goals: campaign.goals,
      tags: campaign.tags?.map((tag) => tag.id),
      tenant: campaign.tenant?.id,
      platforms: campaign.platforms,
      targetAudience: campaign.targetAudience,
      color: campaign.color,
      priority: campaign.priority,
      notifications: campaign.notifications,
    };

    return await strapi.entityService.create('api::campaign.campaign', {
      data: duplicatedData,
    });
  },

  // Get campaign summary for dashboard
  async getSummary(tenantId) {
    const filters = tenantId ? { tenant: { id: tenantId } } : {};

    const campaigns = await strapi.entityService.findMany('api::campaign.campaign', {
      filters,
      populate: ['socialPosts', 'campaignAnalytics'],
    });

    const summary = {
      total: campaigns.length,
      active: 0,
      planning: 0,
      completed: 0,
      totalPosts: 0,
      totalImpressions: 0,
      totalEngagements: 0,
    };

    for (const campaign of campaigns) {
      summary[campaign.campaignStatus]++;
      summary.totalPosts += campaign.socialPosts?.length || 0;

      if (campaign.campaignAnalytics) {
        summary.totalImpressions += Number(campaign.campaignAnalytics.totalImpressions) || 0;
        summary.totalEngagements += Number(campaign.campaignAnalytics.totalEngagements) || 0;
      }
    }

    return summary;
  },
}));
