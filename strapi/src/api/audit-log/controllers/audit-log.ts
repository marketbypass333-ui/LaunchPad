/**
 * audit-log controller
 */

import { factories } from '@strapi/strapi';

export default factories.createCoreController('api::audit-log.audit-log', ({ strapi }) => ({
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
    const results = await strapi.service('api::audit-log.audit-log').query(
      sanitizedQuery.filters,
      {
        limit: sanitizedQuery.pagination?.limit,
        start: sanitizedQuery.pagination?.start,
      }
    );

    const sanitizedResults = await this.sanitizeOutput(results, ctx);

    return this.transformResponse(sanitizedResults);
  },

  async findOne(ctx) {
    const { id } = ctx.params;

    const entity = await strapi.entityService.findOne('api::audit-log.audit-log', id);
    const sanitizedEntity = await this.sanitizeOutput(entity, ctx);

    return this.transformResponse(sanitizedEntity);
  },
}));
