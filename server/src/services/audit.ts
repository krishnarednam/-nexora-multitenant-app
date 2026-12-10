import type { Db } from '../db.js';
import type { Principal } from '../auth.js';

type AuditEntry = {
  companyId: string | null;
  actorType: string;
  actorId?: string | null;
  actorEmail?: string | null;
  action: string;
  entity?: string;
  entityId?: string;
  meta?: Record<string, unknown>;
};

export async function audit(db: Db, e: AuditEntry) {
  await db.query(
    `insert into audit_logs (company_id, actor_type, actor_id, actor_email, action, entity, entity_id, meta)
     values ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [e.companyId, e.actorType, e.actorId ?? null, e.actorEmail ?? null, e.action, e.entity ?? null, e.entityId ?? null,
      JSON.stringify(e.meta ?? {})],
  );
}

export const auditBy = (p: Principal, companyId: string, action: string, entity?: string, entityId?: string,
  meta?: Record<string, unknown>): AuditEntry => ({
  companyId, actorType: p.kind, actorId: p.userId, actorEmail: p.email, action, entity, entityId, meta,
});
