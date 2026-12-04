/**
 * What a person may do with a report right now. The approval queue shows only what these say, and
 * the service guards enforce the same rules (DEC-04, DEC-05, CD-03, CD-07).
 */
import { isBodyLeaderForBody, isSupervisorForGroup } from '../authz/policy';
import type { ActorContext } from '../identity/service';

export type WorkflowStep =
  | 'draft'
  | 'supervisor_review'
  | 'body_approval'
  | 'admin_unblock'
  | 'leader_revision'
  | 'done';

export interface ReportState {
  status: string;
  isBlocked: boolean;
  requiresSupervisorReview: boolean;
  supervisorReviewedAt: Date | null;
  submittedByUserId: string | null;
  groupId: string;
  bodyId: string | null;
}

const AWAITING = ['submitted', 'under_review'];

/** DEC-04. CD-03 (no usable supervisor) is already folded into requiresSupervisorReview at submit. */
export function isSupervisorReviewPending(
  r: Pick<ReportState, 'requiresSupervisorReview' | 'supervisorReviewedAt'>
): boolean {
  return r.requiresSupervisorReview && !r.supervisorReviewedAt;
}

export function evaluateReportActions(actor: ActorContext, r: ReportState) {
  const own = r.submittedByUserId === actor.user.id;
  const open = AWAITING.includes(r.status) && !r.isBlocked && !own;
  const canReview = open && isSupervisorForGroup(actor, r.groupId);
  const canReturn = open && isBodyLeaderForBody(actor, r.bodyId);
  const canApprove = canReturn && !isSupervisorReviewPending(r);
  const selfSubmitted =
    own && (isSupervisorForGroup(actor, r.groupId) || isBodyLeaderForBody(actor, r.bodyId));
  return { canReview, canReturn, canApprove, selfSubmitted };
}

export function workflowStep(r: ReportState): WorkflowStep {
  if (r.status === 'approved') return 'done';
  if (r.status === 'draft' || r.status === 'not_submitted') return 'draft';
  if (r.isBlocked) return 'admin_unblock';
  if (r.status === 'needs_revision') return 'leader_revision';
  return isSupervisorReviewPending(r) ? 'supervisor_review' : 'body_approval';
}
