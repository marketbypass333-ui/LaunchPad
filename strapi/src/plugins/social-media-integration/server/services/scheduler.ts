/**
 * Scheduler Service - Manages scheduled post publishing
 */

import cron from 'node-cron';

const scheduledJobs = new Map();

export default ({ strapi }) => ({
  /**
   * Initialize the scheduler service
   */
  async initialize() {
    strapi.log.info('Scheduler service initialized');

    // Start periodic check for scheduled posts (every minute)
    cron.schedule('* * * * *', async () => {
      await this.processScheduledPosts();
    });

    strapi.log.info('Scheduled post processor started (runs every minute)');
  },

  /**
   * Schedule a post for future publishing
   */
  async schedulePost(post) {
    const scheduledTime = new Date(post.scheduledAt);
    const now = new Date();

    if (scheduledTime <= now) {
      throw new Error('Scheduled time must be in the future');
    }

    const delay = scheduledTime.getTime() - now.getTime();
    const jobId = `post-${post.id}`;

    // Cancel existing job if any
    if (scheduledJobs.has(jobId)) {
      clearTimeout(scheduledJobs.get(jobId));
    }

    // Schedule new job
    const timeout = setTimeout(async () => {
      try {
        await this.publishScheduledPost(post.id);
      } catch (error) {
        strapi.log.error(`Failed to publish scheduled post ${post.id}:`, error);
      } finally {
        scheduledJobs.delete(jobId);
      }
    }, delay);

    scheduledJobs.set(jobId, timeout);

    strapi.log.info(`Post ${post.id} scheduled for ${scheduledTime.toISOString()}`);

    return { jobId, scheduledTime };
  },

  /**
   * Cancel a scheduled post
   */
  async cancelScheduledPost(postId) {
    const jobId = `post-${postId}`;

    if (scheduledJobs.has(jobId)) {
      clearTimeout(scheduledJobs.get(jobId));
      scheduledJobs.delete(jobId);

      await strapi.entityService.update('api::social-post.social-post', postId, {
        data: {
          postStatus: 'draft',
          scheduledAt: null,
        },
      });

      strapi.log.info(`Scheduled post ${postId} cancelled`);
      return true;
    }

    return false;
  },

  /**
   * Reschedule a post
   */
  async reschedulePost(postId, newScheduledAt) {
    await this.cancelScheduledPost(postId);

    const post = await strapi.entityService.update('api::social-post.social-post', postId, {
      data: {
        postStatus: 'scheduled',
        scheduledAt: newScheduledAt,
      },
    });

    return await this.schedulePost(post);
  },

  /**
   * Process all scheduled posts that are due
   */
  async processScheduledPosts() {
    try {
      const now = new Date();

      const duePosts = await strapi.entityService.findMany('api::social-post.social-post', {
        filters: {
          postStatus: 'scheduled',
          scheduledAt: {
            $lte: now,
          },
        },
        populate: ['platforms', 'tenant'],
      });

      if (duePosts.length > 0) {
        strapi.log.info(`Processing ${duePosts.length} scheduled posts`);
      }

      for (const post of duePosts) {
        await this.publishScheduledPost(post.id);
      }
    } catch (error) {
      strapi.log.error('Error processing scheduled posts:', error);
    }
  },

  /**
   * Publish a scheduled post
   */
  async publishScheduledPost(postId) {
    try {
      const post = await strapi.entityService.findOne('api::social-post.social-post', postId, {
        populate: ['platforms', 'mediaAssets', 'author', 'tenant'],
      });

      if (!post) {
        strapi.log.error(`Post ${postId} not found`);
        return;
      }

      if (post.postStatus !== 'scheduled') {
        strapi.log.warn(`Post ${postId} is not in scheduled status, skipping`);
        return;
      }

      strapi.log.info(`Publishing scheduled post ${postId}`);

      // Update status to publishing
      await strapi.entityService.update('api::social-post.social-post', postId, {
        data: {
          postStatus: 'publishing',
        },
      });

      // Publish to all platforms
      const publisher = strapi.plugin('social-media-integration').service('publisher');
      const results = await publisher.publishToAllPlatforms(post);

      strapi.log.info(`Scheduled post ${postId} published successfully`, results);

      return results;
    } catch (error) {
      strapi.log.error(`Failed to publish scheduled post ${postId}:`, error);

      // Mark as failed
      await strapi.entityService.update('api::social-post.social-post', postId, {
        data: {
          postStatus: 'failed',
          publishingErrors: [
            {
              error: error.message,
              timestamp: new Date(),
            },
          ],
        },
      });

      throw error;
    }
  },

  /**
   * Get all scheduled jobs
   */
  getScheduledJobs() {
    return Array.from(scheduledJobs.keys());
  },

  /**
   * Process recurring posts based on schedule rules
   */
  async processRecurringPosts() {
    const now = new Date();

    const dueRules = await strapi.entityService.findMany('api::schedule-rule.schedule-rule', {
      filters: {
        isActive: true,
        nextExecution: {
          $lte: now,
        },
      },
    });

    for (const rule of dueRules) {
      try {
        await this.executeRecurringRule(rule);
      } catch (error) {
        strapi.log.error(`Failed to execute recurring rule ${rule.id}:`, error);
      }
    }
  },

  /**
   * Execute a recurring schedule rule
   */
  async executeRecurringRule(rule) {
    // Create a new post based on the rule's template
    // This is a placeholder - would need template implementation

    // Update rule's execution tracking
    const nextExecution = this.calculateNextExecution(rule);

    await strapi.entityService.update('api::schedule-rule.schedule-rule', rule.id, {
      data: {
        lastExecuted: new Date(),
        nextExecution,
        occurrenceCount: (rule.occurrenceCount || 0) + 1,
      },
    });
  },

  /**
   * Calculate next execution time for a recurring rule
   */
  calculateNextExecution(rule) {
    const now = new Date();

    switch (rule.frequency) {
      case 'daily':
        const next = new Date(now);
        next.setDate(next.getDate() + 1);
        return next;

      case 'weekly':
        const nextWeek = new Date(now);
        nextWeek.setDate(nextWeek.getDate() + 7);
        return nextWeek;

      case 'monthly':
        const nextMonth = new Date(now);
        nextMonth.setMonth(nextMonth.getMonth() + 1);
        return nextMonth;

      default:
        return null;
    }
  },
});
