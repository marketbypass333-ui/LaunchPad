/**
 * social-post controller
 */

import { factories } from '@strapi/strapi';

export default factories.createCoreController('api::social-post.social-post', ({ strapi }) => ({
  // Find posts with advanced filtering
  async find(ctx) {
    const { query } = ctx;
    
    // Add tenant filtering for multi-tenancy
    if (ctx.state.user?.tenant) {
      query.filters = {
        ...query.filters,
        tenant: { id: ctx.state.user.tenant.id },
      };
    }

    // Sanitize query parameters
    const sanitizedQuery = await this.sanitizeQuery(ctx);
    const { results, pagination } = await strapi.service('api::social-post.social-post').find(sanitizedQuery);

    const sanitizedResults = await this.sanitizeOutput(results, ctx);

    return this.transformResponse(sanitizedResults, { pagination });
  },

  // Find one post
  async findOne(ctx) {
    const { id } = ctx.params;
    const { query } = ctx;

    const entity = await strapi.service('api::social-post.social-post').findOne(id, query);
    const sanitizedEntity = await this.sanitizeOutput(entity, ctx);

    return this.transformResponse(sanitizedEntity);
  },

  // Create a new social post
  async create(ctx) {
    const user = ctx.state.user;
    const { data } = ctx.request.body;

    // Set author and tenant
    data.author = user.id;
    if (user.tenant) {
      data.tenant = user.tenant.id;
    }

    // Set default approval status based on user role
    if (!data.approvalStatus) {
      data.approvalStatus = user.role?.type === 'admin' ? 'approved' : 'draft';
    }

    const entity = await strapi.service('api::social-post.social-post').create({
      data,
    });

    const sanitizedEntity = await this.sanitizeOutput(entity, ctx);

    return this.transformResponse(sanitizedEntity);
  },

  // Update a post
  async update(ctx) {
    const { id } = ctx.params;
    const { data } = ctx.request.body;

    const entity = await strapi.service('api::social-post.social-post').update(id, {
      data,
    });

    const sanitizedEntity = await this.sanitizeOutput(entity, ctx);

    return this.transformResponse(sanitizedEntity);
  },

  // Delete a post
  async delete(ctx) {
    const { id } = ctx.params;

    const entity = await strapi.service('api::social-post.social-post').delete(id);
    const sanitizedEntity = await this.sanitizeOutput(entity, ctx);

    return this.transformResponse(sanitizedEntity);
  },

  // Publish a post immediately
  async publish(ctx) {
    const { id } = ctx.params;
    const user = ctx.state.user;

    try {
      const post = await strapi.service('api::social-post.social-post').publish(id, user);
      const sanitizedPost = await this.sanitizeOutput(post, ctx);

      return this.transformResponse(sanitizedPost);
    } catch (error) {
      ctx.throw(500, `Failed to publish post: ${error.message}`);
    }
  },

  // Schedule a post
  async schedule(ctx) {
    const { id } = ctx.params;
    const { scheduledAt, timezone } = ctx.request.body;

    if (!scheduledAt) {
      return ctx.badRequest('scheduledAt is required');
    }

    try {
      const post = await strapi.service('api::social-post.social-post').schedule(id, {
        scheduledAt,
        timezone: timezone || 'UTC',
      });

      const sanitizedPost = await this.sanitizeOutput(post, ctx);

      return this.transformResponse(sanitizedPost);
    } catch (error) {
      ctx.throw(500, `Failed to schedule post: ${error.message}`);
    }
  },

  // Preview a post before publishing
  async preview(ctx) {
    const { id } = ctx.params;

    try {
      const preview = await strapi.service('api::social-post.social-post').generatePreview(id);

      return { data: preview };
    } catch (error) {
      ctx.throw(500, `Failed to generate preview: ${error.message}`);
    }
  },

  // Duplicate a post
  async duplicate(ctx) {
    const { id } = ctx.params;
    const user = ctx.state.user;

    try {
      const duplicatedPost = await strapi.service('api::social-post.social-post').duplicate(id, user);
      const sanitizedPost = await this.sanitizeOutput(duplicatedPost, ctx);

      return this.transformResponse(sanitizedPost);
    } catch (error) {
      ctx.throw(500, `Failed to duplicate post: ${error.message}`);
    }
  },

  // Bulk operations
  async bulkAction(ctx) {
    const { action, ids, data } = ctx.request.body;

    if (!action || !ids || !Array.isArray(ids)) {
      return ctx.badRequest('Invalid bulk action request');
    }

    try {
      const result = await strapi.service('api::social-post.social-post').bulkAction(action, ids, data);

      return { data: result };
    } catch (error) {
      ctx.throw(500, `Bulk action failed: ${error.message}`);
    }
  },

  // Get optimal posting times
  async optimalTimes(ctx) {
    const { platform, timezone } = ctx.query;

    try {
      const times = await strapi.service('api::social-post.social-post').calculateOptimalTimes({
        platform,
        timezone: timezone || 'UTC',
        tenantId: ctx.state.user?.tenant?.id,
      });

      return { data: times };
    } catch (error) {
      ctx.throw(500, `Failed to calculate optimal times: ${error.message}`);
    }
  },
}));
