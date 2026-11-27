import { entity, int, role, set, text, uuid } from '@microsoft/rayfin-core';

@entity()
@role('authenticated', 'read')
@role('authenticated', 'create', { policy: (claims, item) => claims.sub.eq(item.createdBy) })
@role('authenticated', 'update', {
  policy: (claims, item) => claims.sub.eq(item.createdBy),
  exclude: ['createdBy'],
})
@role('authenticated', 'delete', { policy: (claims, item) => claims.sub.eq(item.createdBy) })
export class Control {
  @uuid() id!: string;
  @text({ min: 2, max: 20 }) code!: string;
  @text({ min: 3, max: 120 }) title!: string;
  @set('access', 'change', 'data', 'vendor', 'continuity', 'security')
  domain!: 'access' | 'change' | 'data' | 'vendor' | 'continuity' | 'security';
  @set('daily', 'weekly', 'monthly', 'quarterly', 'annual')
  frequency!: 'daily' | 'weekly' | 'monthly' | 'quarterly' | 'annual';
  @int() populationSize!: number;
  @int() weight!: number;
  @text({ min: 1, max: 255 }) createdBy!: string;
}
