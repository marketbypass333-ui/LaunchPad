/**
 * Formatter Service - Formats content for different social media platforms
 */

export default ({ strapi }) => ({
  /**
   * Format content for a specific platform
   */
  async formatForPlatform(post, platform, customizations = {}) {
    const baseContent = {
      text: post.plainTextContent || this.stripHtml(post.content),
      media: await this.prepareMedia(post.mediaAssets),
      hashtags: post.hashTags || [],
      mentions: post.mentions || [],
      link: customizations.link || null,
    };

    switch (platform) {
      case 'facebook':
        return this.formatForFacebook(baseContent, customizations);

      case 'instagram':
        return this.formatForInstagram(baseContent, customizations);

      case 'twitter':
        return this.formatForTwitter(baseContent, customizations);

      case 'linkedin':
        return this.formatForLinkedIn(baseContent, customizations);

      case 'tiktok':
        return this.formatForTikTok(baseContent, customizations);

      default:
        return baseContent;
    }
  },

  /**
   * Format for Facebook
   */
  formatForFacebook(content, customizations) {
    return {
      message: this.truncateText(content.text, 63206), // Facebook limit
      media: content.media,
      link: customizations.link,
      tags: customizations.pageTags || [],
      published: customizations.published !== false,
    };
  },

  /**
   * Format for Instagram
   */
  formatForInstagram(content, customizations) {
    let caption = content.text;

    // Add hashtags (Instagram allows up to 30)
    if (content.hashtags.length > 0) {
      const hashtagString = content.hashtags
        .slice(0, 30)
        .map((tag) => `#${tag}`)
        .join(' ');
      caption = `${caption}\n\n${hashtagString}`;
    }

    return {
      caption: this.truncateText(caption, 2200), // Instagram limit
      media: content.media.slice(0, 10), // Max 10 images/videos
      location: customizations.location || null,
      userTags: customizations.userTags || [],
    };
  },

  /**
   * Format for Twitter/X
   */
  formatForTwitter(content, customizations) {
    let text = content.text;

    // Twitter character limit is 280
    const maxLength = 280;
    let availableLength = maxLength;

    // Reserve space for media URL (approximately 23 characters)
    if (content.media.length > 0) {
      availableLength -= 24;
    }

    // Reserve space for link
    if (content.link) {
      availableLength -= 24;
    }

    // Add hashtags if they fit
    const hashtagString = content.hashtags.map((tag) => `#${tag}`).join(' ');
    if (text.length + hashtagString.length + 1 <= availableLength) {
      text = `${text} ${hashtagString}`;
    } else {
      text = this.truncateText(text, availableLength);
    }

    return {
      text: text,
      media: content.media.slice(0, 4), // Max 4 images or 1 video
      reply: customizations.replyTo || null,
      quote: customizations.quote || null,
    };
  },

  /**
   * Format for LinkedIn
   */
  formatForLinkedIn(content, customizations) {
    return {
      text: this.truncateText(content.text, 3000), // LinkedIn limit
      media: content.media,
      article: customizations.article || null,
      visibility: customizations.visibility || 'PUBLIC',
    };
  },

  /**
   * Format for TikTok
   */
  formatForTikTok(content, customizations) {
    return {
      description: this.truncateText(content.text, 2200),
      video: content.media[0], // TikTok only supports video
      privacy: customizations.privacy || 'PUBLIC_TO_EVERYONE',
      disableComment: customizations.disableComment || false,
      disableDuet: customizations.disableDuet || false,
      disableStitch: customizations.disableStitch || false,
    };
  },

  /**
   * Prepare media assets for publishing
   */
  async prepareMedia(mediaAssets) {
    if (!mediaAssets || mediaAssets.length === 0) {
      return [];
    }

    return mediaAssets.map((asset) => ({
      type: asset.mime.startsWith('image/') ? 'image' : 'video',
      url: asset.url,
      alt: asset.alternativeText || '',
      caption: asset.caption || '',
    }));
  },

  /**
   * Strip HTML tags from content
   */
  stripHtml(html) {
    if (!html) return '';

    return html
      .replace(/<[^>]*>/g, '')
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .trim();
  },

  /**
   * Truncate text to specified length
   */
  truncateText(text, maxLength) {
    if (!text || text.length <= maxLength) {
      return text;
    }

    return text.substring(0, maxLength - 3) + '...';
  },

  /**
   * Extract mentions from text
   */
  extractMentions(text, platform) {
    const mentionPattern = /@(\w+)/g;
    const mentions = [];
    let match;

    while ((match = mentionPattern.exec(text)) !== null) {
      mentions.push(match[1]);
    }

    return mentions;
  },

  /**
   * Extract hashtags from text
   */
  extractHashtags(text) {
    const hashtagPattern = /#(\w+)/g;
    const hashtags = [];
    let match;

    while ((match = hashtagPattern.exec(text)) !== null) {
      hashtags.push(match[1]);
    }

    return hashtags;
  },

  /**
   * Validate content for platform requirements
   */
  async validateContent(post, platform) {
    const errors = [];

    switch (platform) {
      case 'instagram':
        if (!post.mediaAssets || post.mediaAssets.length === 0) {
          errors.push('Instagram posts require at least one image or video');
        }
        break;

      case 'tiktok':
        if (!post.mediaAssets || post.mediaAssets.length === 0) {
          errors.push('TikTok posts require a video');
        } else if (post.mediaAssets[0].mime.startsWith('image/')) {
          errors.push('TikTok only supports video content');
        }
        break;

      case 'twitter':
        const twitterContent = await this.formatForPlatform(post, 'twitter');
        if (twitterContent.text.length > 280) {
          errors.push('Twitter post exceeds 280 character limit');
        }
        break;
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  },
});
