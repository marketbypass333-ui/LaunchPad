/**
 * social-post service
 */

import { factories } from '@strapi/strapi';

export default factories.createCoreService('api::social-post.social-post', ({ strapi }) => ({
  // Find posts with custom logic
  async find(params) {
    const results = await strapi.entityService.findMany('api::social-post.social-post', {
      ...params,
      populate: {
        mediaAssets: true,
        campaign: true,
        author: true,
        tags: true,
        postAnalytics: true,
        tenant: true,
      },
    });

    const pagination = {}; // Implement pagination logic as needed

    return { results, pagination };
  },

  // Find one post
  async findOne(id, params) {
    return strapi.entityService.findOne('api::social-post.social-post', id, {
      ...params,
      populate: {
        mediaAssets: true,
        campaign: true,
        author: true,
        approvers: true,
        tags: true,
        postAnalytics: true,
        comments: {
          populate: ['author'],
        },
        tenant: true,
      },
    });
  },

  // Create a new post
  async create(params) {
    const post = await strapi.entityService.create('api::social-post.social-post', params);

    // Create audit log
    await strapi.service('api::audit-log.audit-log').log({
      action: 'social-post.create',
      entityType: 'social-post',
      entityId: post.id,
      user: params.data.author,
      tenant: params.data.tenant,
      metadata: { postId: post.id, title: post.title },
    });

    return post;
  },

  // Update a post
  async update(id, params) {
    const existingPost = await strapi.entityService.findOne('api::social-post.social-post', id);

    const updatedPost = await strapi.entityService.update('api::social-post.social-post', id, params);

    // Create audit log
    await strapi.service('api::audit-log.audit-log').log({
      action: 'social-post.update',
      entityType: 'social-post',
      entityId: id,
      changes: {
        before: existingPost,
        after: updatedPost,
      },
    });

    return updatedPost;
  },

  // Delete a post
  async delete(id) {
    const post = await strapi.entityService.delete('api::social-post.social-post', id);

    // Create audit log
    await strapi.service('api::audit-log.audit-log').log({
      action: 'social-post.delete',
      entityType: 'social-post',
      entityId: id,
    });

    return post;
  },

  // Publish a post to social media platforms
  async publish(postId, user) {
    const post = await this.findOne(postId, {});

    if (!post) {
      throw new Error('Post not found');
    }

    if (post.postStatus === 'published') {
      throw new Error('Post is already published');
    }

    if (post.approvalStatus !== 'approved' && user.role?.type !== 'admin') {
      throw new Error('Post must be approved before publishing');
    }

    // Update post status
    const updatedPost = await strapi.entityService.update('api::social-post.social-post', postId, {
      data: {
        postStatus: 'publishing',
      },
    });

    // Queue publishing job
    await strapi.service('plugin::social-media-integration.publisher').publishToAllPlatforms(updatedPost);

    // Create audit log
    await strapi.service('api::audit-log.audit-log').log({
      action: 'social-post.publish',
      entityType: 'social-post',
      entityId: postId,
      user: user.id,
    });

    return updatedPost;
  },

  // Schedule a post
  async schedule(postId, { scheduledAt, timezone }) {
    const post = await this.findOne(postId, {});

    if (!post) {
      throw new Error('Post not found');
    }

    const scheduledDate = new Date(scheduledAt);
    const now = new Date();

    if (scheduledDate <= now) {
      throw new Error('Scheduled time must be in the future');
    }

    const updatedPost = await strapi.entityService.update('api::social-post.social-post', postId, {
      data: {
        postStatus: 'scheduled',
        scheduledAt: scheduledDate,
        timezone,
      },
    });

    // Queue scheduling job
    await strapi.service('plugin::social-media-integration.scheduler').schedulePost(updatedPost);

    return updatedPost;
  },

  // Generate preview for different platforms
  async generatePreview(postId) {
    const post = await this.findOne(postId, {});

    if (!post) {
      throw new Error('Post not found');
    }

    const previews = {};

    for (const platformConfig of post.platforms) {
      const platform = platformConfig.platform;

      previews[platform] = await strapi
        .service('plugin::social-media-integration.formatter')
        .formatForPlatform(post, platform);
    }

    return previews;
  },

  // Duplicate a post
  async duplicate(postId, user) {
    const post = await this.findOne(postId, {});

    if (!post) {
      throw new Error('Post not found');
    }

    const duplicatedData = {
      title: `${post.title} (Copy)`,
      content: post.content,
      plainTextContent: post.plainTextContent,
      mediaAssets: post.mediaAssets?.map((asset) => asset.id),
      platforms: post.platforms,
      postStatus: 'draft',
      approvalStatus: 'draft',
      author: user.id,
      campaign: post.campaign?.id,
      tags: post.tags?.map((tag) => tag.id),
      tenant: post.tenant?.id,
      postMetadata: post.postMetadata,
      hashTags: post.hashTags,
      timezone: post.timezone,
    };

    return await this.create({ data: duplicatedData });
  },

  // Bulk operations
  async bulkAction(action, ids, data) {
    const results = {
      success: [],
      failed: [],
    };

    for (const id of ids) {
      try {
        switch (action) {
          case 'delete':
            await this.delete(id);
            results.success.push(id);
            break;

          case 'update':
            await this.update(id, { data });
            results.success.push(id);
            break;

          case 'publish':
            await this.publish(id, data.user);
            results.success.push(id);
            break;

          case 'archive':
            await this.update(id, { data: { postStatus: 'archived' } });
            results.success.push(id);
            break;

          default:
            throw new Error(`Unknown action: ${action}`);
        }
      } catch (error) {
        results.failed.push({ id, error: error.message });
      }
    }

    return results;
  },

  // Calculate optimal posting times based on historical data
  async calculateOptimalTimes({ platform, timezone, tenantId }) {
    // This would analyze historical post performance data
    // For now, returning default optimal times
    const optimalTimes = {
      facebook: [
        { day: 'Monday', time: '13:00', score: 0.85 },
        { day: 'Wednesday', time: '15:00', score: 0.90 },
        { day: 'Thursday', time: '11:00', score: 0.88 },
      ],
      instagram: [
        { day: 'Tuesday', time: '11:00', score: 0.87 },
        { day: 'Wednesday', time: '14:00', score: 0.92 },
        { day: 'Sunday', time: '19:00', score: 0.85 },
      ],
      twitter: [
        { day: 'Monday', time: '12:00', score: 0.82 },
        { day: 'Wednesday', time: '17:00', score: 0.86 },
        { day: 'Friday', time: '09:00', score: 0.84 },
      ],
      linkedin: [
        { day: 'Tuesday', time: '10:00', score: 0.89 },
        { day: 'Wednesday', time: '12:00', score: 0.91 },
        { day: 'Thursday', time: '14:00', score: 0.88 },
      ],
    };

    return platform ? optimalTimes[platform] || [] : optimalTimes;
  },
}));
