/**
 * Social Media Integration Plugin - Bootstrap
 */

export default async ({ strapi }) => {
  strapi.log.info('Bootstrapping Social Media Integration Plugin...');

  // Initialize scheduling service
  const scheduler = strapi.plugin('social-media-integration').service('scheduler');
  if (scheduler && scheduler.initialize) {
    await scheduler.initialize();
    strapi.log.info('Scheduler initialized');
  }

  // Start background workers
  const publisher = strapi.plugin('social-media-integration').service('publisher');
  if (publisher && publisher.initialize) {
    await publisher.initialize();
    strapi.log.info('Publisher initialized');
  }

  // Sync pending scheduled posts
  try {
    const scheduledPosts = await strapi.entityService.findMany('api::social-post.social-post', {
      filters: {
        postStatus: 'scheduled',
        scheduledAt: { $gte: new Date() },
      },
    });

    strapi.log.info(`Found ${scheduledPosts.length} scheduled posts to sync`);

    for (const post of scheduledPosts) {
      await scheduler.schedulePost(post);
    }
  } catch (error) {
    strapi.log.error('Failed to sync scheduled posts:', error);
  }

  strapi.log.info('Social Media Integration Plugin bootstrapped successfully');
};
