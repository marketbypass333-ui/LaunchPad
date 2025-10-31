/**
 * Social Media Integration Plugin - Register
 */

export default ({ strapi }) => {
  // Register plugin services
  strapi.log.info('Registering Social Media Integration Plugin...');

  // Initialize background job queues
  if (strapi.config.get('plugin.social-media-integration.enableBackgroundJobs', true)) {
    strapi.log.info('Initializing background job queues...');
  }

  // Register webhook handlers
  strapi.log.info('Registering social media webhook handlers...');

  strapi.log.info('Social Media Integration Plugin registered successfully');
};
