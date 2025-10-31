/**
 * campaign router
 */

import { factories } from '@strapi/strapi';

const defaultRoutes = factories.createCoreRouter('api::campaign.campaign');

const customRoutes = {
  routes: [
    {
      method: 'GET',
      path: '/campaigns/:id/analytics',
      handler: 'campaign.analytics',
      config: {
        policies: [],
        middlewares: [],
      },
    },
    {
      method: 'POST',
      path: '/campaigns/:id/duplicate',
      handler: 'campaign.duplicate',
      config: {
        policies: [],
        middlewares: [],
      },
    },
    {
      method: 'GET',
      path: '/campaigns/summary',
      handler: 'campaign.summary',
      config: {
        policies: [],
        middlewares: [],
      },
    },
  ],
};

export default {
  routes: [...defaultRoutes.routes, ...customRoutes.routes],
};
