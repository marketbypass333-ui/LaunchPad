/**
 * campaign controller
 */

import { factories } from '@strapi/strapi';

export default factories.createCoreController('api::campaign.campaign', ({ strapi }) => ({
  // Find campaigns
  async find(ctx) {
    const { query } = ctx;
    
    // Add tenant filtering
    if (ctx.state.user?.tenant) {
      query.filters = {
        ...query.filters,
        tenant: { id: ctx.state.user.tenant.id },
      };
    }

    const sanitizedQuery = await this.sanitizeQuery(ctx);
    const { results, pagination } = await strapi.service('api::campaign.campaign').find(sanitizedQuery);

    const sanitizedResults = await this.sanitizeOutput(results, ctx);

    return this.transformResponse(sanitizedResults, { pagination });
  },

  // Get campaign analytics
  async analytics(ctx) {
    const { id } = ctx.params;

    try {
      const analytics = await strapi.service('api::campaign.campaign').getAnalytics(id);

      return { data: analytics };
    } catch (error) {
      ctx.throw(500, `Failed to get campaign analytics: ${error.message}`);
    }
  },

  // Duplicate a campaign
  async duplicate(ctx) {
    const { id } = ctx.params;
    const user = ctx.state.user;

    try {
      const duplicatedCampaign = await strapi.service('api::campaign.campaign').duplicate(id, user);
      const sanitizedCampaign = await this.sanitizeOutput(duplicatedCampaign, ctx);

      return this.transformResponse(sanitizedCampaign);
    } catch (error) {
      ctx.throw(500, `Failed to duplicate campaign: ${error.message}`);
    }
  },

  // Get campaign summary
  async summary(ctx) {
    const tenantId = ctx.state.user?.tenant?.id;

    try {
      const summary = await strapi.service('api::campaign.campaign').getSummary(tenantId);

      return { data: summary };
    } catch (error) {
      ctx.throw(500, `Failed to get campaign summary: ${error.message}`);
    }
  },
}));
