import { date, entity, int, role, text, uuid } from '@microsoft/rayfin-core';

/** Append-only audit evidence record. No update or delete permitted. */
@entity()
@role('authenticated', 'read')
@role('authenticated', 'create', { policy: (claims, item) => claims.sub.eq(item.createdBy) })
export class Evidence {
  @uuid() id!: string;
  @uuid() controlId!: string;
  @date() collectedOn!: Date;
  @int() sampleSize!: number;
  @int() exceptions!: number;
  @text({ max: 300, optional: true }) note?: string;
  @text({ min: 1, max: 255 }) createdBy!: string;
}
