/**
 * audit-log service
 */

import { factories } from '@strapi/strapi';

export default factories.createCoreService('api::audit-log.audit-log', ({ strapi }) => ({
  /**
   * Log an audit event
   */
  async log(data) {
    try {
      const auditLog = await strapi.entityService.create('api::audit-log.audit-log', {
        data: {
          action: data.action,
          entityType: data.entityType,
          entityId: data.entityId,
          user: data.user,
          tenant: data.tenant,
          changes: data.changes || {},
          ipAddress: data.ipAddress,
          userAgent: data.userAgent,
          metadata: data.metadata || {},
          severity: data.severity || 'info',
          category: data.category || 'content',
          sessionId: data.sessionId,
          result: data.result || 'success',
        },
      });

      return auditLog;
    } catch (error) {
      strapi.log.error('Failed to create audit log:', error);
      // Don't throw error to prevent breaking the main operation
      return null;
    }
  },

  /**
   * Query audit logs with filters
   */
  async query(filters, options = {}) {
    return await strapi.entityService.findMany('api::audit-log.audit-log', {
      filters,
      ...options,
      sort: { createdAt: 'desc' },
      populate: ['user', 'tenant'],
    });
  },

  /**
   * Get audit logs for a specific entity
   */
  async getEntityLogs(entityType, entityId) {
    return await this.query({
      entityType,
      entityId,
    });
  },

  /**
   * Get user activity logs
   */
  async getUserLogs(userId, limit = 100) {
    return await strapi.entityService.findMany('api::audit-log.audit-log', {
      filters: {
        user: userId,
      },
      limit,
      sort: { createdAt: 'desc' },
    });
  },

  /**
   * Get tenant activity logs
   */
  async getTenantLogs(tenantId, dateRange = {}) {
    const filters = {
      tenant: tenantId,
    };

    if (dateRange.start) {
      filters.createdAt = { $gte: dateRange.start };
    }

    if (dateRange.end) {
      filters.createdAt = { ...filters.createdAt, $lte: dateRange.end };
    }

    return await this.query(filters);
  },

  /**
   * Clean up old audit logs
   */
  async cleanup(retentionDays = 90) {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - retentionDays);

    const oldLogs = await strapi.entityService.findMany('api::audit-log.audit-log', {
      filters: {
        createdAt: {
          $lt: cutoffDate,
        },
      },
    });

    let deleted = 0;

    for (const log of oldLogs) {
      await strapi.entityService.delete('api::audit-log.audit-log', log.id);
      deleted++;
    }

    strapi.log.info(`Cleaned up ${deleted} old audit logs`);

    return deleted;
  },
}));
