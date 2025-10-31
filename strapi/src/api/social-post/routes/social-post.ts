/**
 * social-post router
 */

import { factories } from '@strapi/strapi';

const defaultRoutes = factories.createCoreRouter('api::social-post.social-post');

const customRoutes = {
  routes: [
    {
      method: 'POST',
      path: '/social-posts/:id/publish',
      handler: 'social-post.publish',
      config: {
        policies: [],
        middlewares: [],
      },
    },
    {
      method: 'POST',
      path: '/social-posts/:id/schedule',
      handler: 'social-post.schedule',
      config: {
        policies: [],
        middlewares: [],
      },
    },
    {
      method: 'GET',
      path: '/social-posts/:id/preview',
      handler: 'social-post.preview',
      config: {
        policies: [],
        middlewares: [],
      },
    },
    {
      method: 'POST',
      path: '/social-posts/:id/duplicate',
      handler: 'social-post.duplicate',
      config: {
        policies: [],
        middlewares: [],
      },
    },
    {
      method: 'POST',
      path: '/social-posts/bulk',
      handler: 'social-post.bulkAction',
      config: {
        policies: [],
        middlewares: [],
      },
    },
    {
      method: 'GET',
      path: '/social-posts/optimal-times',
      handler: 'social-post.optimalTimes',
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
