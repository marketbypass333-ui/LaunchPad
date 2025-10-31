/**
 * Social Media Integration Plugin - Services Index
 */

import publisher from './publisher';
import scheduler from './scheduler';
import formatter from './formatter';
import oauth from './oauth';
import analytics from './analytics';
import facebook from './platforms/facebook';
import instagram from './platforms/instagram';
import twitter from './platforms/twitter';
import linkedin from './platforms/linkedin';
import tiktok from './platforms/tiktok';

export default {
  publisher,
  scheduler,
  formatter,
  oauth,
  analytics,
  facebook,
  instagram,
  twitter,
  linkedin,
  tiktok,
};
