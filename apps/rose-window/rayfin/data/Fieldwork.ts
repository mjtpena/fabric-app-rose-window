import { date, entity, role, text, uuid } from '@microsoft/rayfin-core';

/** Admin-only in domain; owner policy enforced at row level. */
@entity()
@role('authenticated', 'read')
@role('authenticated', 'create', { policy: (claims, item) => claims.sub.eq(item.createdBy) })
@role('authenticated', 'update', {
  policy: (claims, item) => claims.sub.eq(item.createdBy),
  exclude: ['createdBy'],
})
@role('authenticated', 'delete', { policy: (claims, item) => claims.sub.eq(item.createdBy) })
export class Fieldwork {
  @uuid() id!: string;
  @text({ min: 3, max: 80 }) name!: string;
  @date() startsOn!: Date;
  @text({ min: 1, max: 255 }) createdBy!: string;
}
