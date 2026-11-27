import { date, entity, role, set, text, uuid } from '@microsoft/rayfin-core';

@entity()
@role('authenticated', 'read')
@role('authenticated', 'create', { policy: (claims, item) => claims.sub.eq(item.createdBy) })
@role('authenticated', 'update', {
  policy: (claims, item) => claims.sub.eq(item.createdBy),
  exclude: ['createdBy'],
})
@role('authenticated', 'delete', { policy: (claims, item) => claims.sub.eq(item.createdBy) })
export class Remediation {
  @uuid() id!: string;
  @uuid() controlId!: string;
  @text({ min: 3, max: 120 }) title!: string;
  @date() dueOn!: Date;
  @set('open', 'done') status!: 'open' | 'done';
  @text({ min: 1, max: 255 }) createdBy!: string;
}
