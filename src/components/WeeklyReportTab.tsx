'use client';

import { ReviewSubmitDialog } from './ReviewSubmitDialog';
import { shortName, thaiLabel } from '@/lib/thai-labels';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CloudOff,
  Minus,
  Plus,
  Save,
  Send,
  Sparkles,
  UserPlus,
  Wifi,
} from '@/components/icons';
import { apiRequest } from '@/lib/api-client';
import { formatPeriodLabel } from '@/lib/period-label';
import { waitingText } from '@/lib/approval-queue';
import { normalizeThaiPhone } from '@/lib/phone';
import {
  buildDraftKey,
  clearOfflineDraft,
  draftEpoch,
  loadOfflineDraft,
  saveOfflineDraft,
  type AttendanceStatusValue,
  type OfflineDraftRecord,
} from '@/lib/offline-drafts';
import {
  classifySaveError,
  decideDraft,
  fromDraftPayload,
  sameAsServer,
  saveErrorMessage,
  toDraftPayload,
  type WebReportForm,
} from '@/lib/web-report-draft';
import { createRetryKeyKeeper } from '@/lib/idempotency';
import type { WorkspacePayload } from '@/lib/types';
import { StatusBadge } from './StatusBadge';

const EMPTY_CONTENT_STATE = {
  teachingTopic: '',
  scriptureRef: '',
  actPrayer: false,
  actFellowship: false,
  actOther: '',
  locationText: '',
  atmosphereNotes: '',
  followupNeedsText: '',
  nextWeekPlan: '',
  supportNeededText: '',
};

const QUICK_SUMMARY_CHIPS = [
  'นมัสการเปี่ยมพลัง สมาชิกมีส่วนร่วมครบ',
  'หนุนใจเยาวชนคนรุ่นใหม่และแบ่งปันพระวจนะ',
  'ฉลองคำพยานชีวิตและต้อนรับผู้เยี่ยมใหม่',
];

const QUICK_PRAYER_CHIPS = [
  'สุขภาพครอบครัวผู้สูงอายุในชุมชน',
  'การเรียนและการสอบของเยาวชน Gen Z / Alpha',
  'การงานและเศรษฐกิจของครอบครัวสมาชิก',
];

export function WeeklyReportTab({
  workspace,
  preselectedGroupId,
  onRefresh,
}: {
  workspace: WorkspacePayload;
  preselectedGroupId?: string | null;
  onRefresh: () => Promise<void>;
}) {
  const period = workspace.overview.selectedPeriod;
  const leaderGroupIds = useMemo(
    () => new Set(workspace.actor.groupLeaderGroupIds),
    [workspace.actor.groupLeaderGroupIds]
  );

  const editableGroups = workspace.groups.filter((g) => leaderGroupIds.has(g.id));
  const [selectedGroupId, setSelectedGroupId] = useState<string>(
    preselectedGroupId && editableGroups.some((g) => g.id === preselectedGroupId)
      ? preselectedGroupId
      : editableGroups[0]?.id ?? workspace.groups[0]?.id ?? ''
  );

  useEffect(() => {
    if (
      preselectedGroupId &&
      editableGroups.some((g) => g.id === preselectedGroupId)
    ) {
      setSelectedGroupId(preselectedGroupId);
    }
  }, [preselectedGroupId, editableGroups]);

  const canEditSelected = leaderGroupIds.has(selectedGroupId);
  const selectedGroup = workspace.groups.find((g) => g.id === selectedGroupId);
  const groupMembers = useMemo(
    () => workspace.members.filter((m) => m.groupId === selectedGroupId),
    [workspace.members, selectedGroupId]
  );
  const groupMembersRef = useRef(groupMembers);
  groupMembersRef.current = groupMembers;

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [reviewing, setReviewing] = useState(false);
  const closeReview = useCallback(() => setReviewing(false), []);
  const submitKeys = useRef(createRetryKeyKeeper());
  const [meetingHeld, setMeetingHeld] = useState(true);
  const [notHeldReason, setNotHeldReason] = useState('');
  const [meetingDate, setMeetingDate] = useState(period.startDate);
  const [totalAttendees, setTotalAttendees] = useState(0);
  const [memberAttendees, setMemberAttendees] = useState(0);
  const [newVisitorsCount, setNewVisitorsCount] = useState(0);
  const [returningVisitorsCount, setReturningVisitorsCount] = useState(0);
  const [childrenCount, setChildrenCount] = useState(0);
  const [offeringAmountThb, setOfferingAmountThb] = useState('0');
  const [summaryNotes, setSummaryNotes] = useState('');
  const [prayerRequests, setPrayerRequests] = useState('');
  const [careNeedsNotes, setCareNeedsNotes] = useState('');
  // FR-07.2 content fields
  const [content, setContent] = useState(EMPTY_CONTENT_STATE);
  const [attendanceMap, setAttendanceMap] = useState<
    Record<string, AttendanceStatusValue>
  >({});

  const [reportStatus, setReportStatus] = useState<string>('not_submitted');
  const [revisionReason, setRevisionReason] = useState<string | null>(null);
  const [isBlocked, setIsBlocked] = useState(false);
  const [blockedReason, setBlockedReason] = useState<string | null>(null);
  const [version, setVersion] = useState<number | undefined>(undefined);

  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [isOnline, setIsOnline] = useState(true);

  // Draft safety: what is on screen, what the server holds, and what is still only on this device.
  const userId = workspace.actor.user.id;
  const currentKey = `${period.id}:${selectedGroupId}`;
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'offline_draft' | 'failed'>('loading');
  const [formKey, setFormKey] = useState('');
  const [baseline, setBaseline] = useState<WebReportForm | null>(null);
  const [conflict, setConflict] = useState<{ form: WebReportForm; baseVersion?: number } | null>(null);
  const [lockedDraft, setLockedDraft] = useState(false);
  const [badge, setBadge] = useState<{ kind: 'local' | 'server' | 'local_failed'; at: string } | null>(null);
  const seqRef = useRef(0);
  const pendingRef = useRef<{ record: OfflineDraftRecord; epoch: number } | null>(null);
  const writtenRef = useRef<string>('');
  const dirtyRef = useRef(false);
  const membersRef = useRef(groupMembers);
  membersRef.current = groupMembers;
  const saveKeys = useRef(createRetryKeyKeeper());
  // Async work may finish after the person has moved to another group: these say what is on screen now.
  const draftKeyRef = useRef('');
  draftKeyRef.current = buildDraftKey(period.id, selectedGroupId, userId);
  const formKeyRef = useRef(formKey);
  formKeyRef.current = formKey;
  const listedStatusRef = useRef(selectedGroup?.currentReport.status);
  listedStatusRef.current = selectedGroup?.currentReport.status;

  const clock = () =>
    new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Bangkok' });

  // Quick inline visitor state (DEC-10 PDPA)
  const [showVisitorForm, setShowVisitorForm] = useState(false);
  const [visitorName, setVisitorName] = useState('');
  const [visitorNickname, setVisitorNickname] = useState('');
  const [visitorPhone, setVisitorPhone] = useState('');
  const [visitorConsent, setVisitorConsent] = useState(false);
  const [visitorFollowUp, setVisitorFollowUp] = useState(true);
  const [visitorError, setVisitorError] = useState<string | null>(null);
  const [visitorBusy, setVisitorBusy] = useState(false);

  useEffect(() => {
    setIsOnline(typeof navigator !== 'undefined' ? navigator.onLine : true);
    const goOnline = () => setIsOnline(true);
    const goOffline = () => setIsOnline(false);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  /** Writes anything still waiting to this device. Never contacts the server (CD-01). */
  const flushDraft = useCallback(async (): Promise<boolean> => {
    const pending = pendingRef.current;
    if (!pending) return true;
    pendingRef.current = null;
    // Logout wiped the drafts after this was queued: do not bring it back (DEC-06).
    if (pending.epoch !== draftEpoch()) return false;
    const ok = await saveOfflineDraft(pending.record);
    // A late write for another group must not mark (or later clear) the one now shown.
    if (pending.record.key !== draftKeyRef.current) return ok;
    if (ok) writtenRef.current = JSON.stringify(pending.record.payload);
    setBadge({ kind: ok ? 'local' : 'local_failed', at: clock() });
    return ok;
  }, []);

  function applyForm(f: WebReportForm) {
    setMeetingHeld(f.meetingHeld);
    setNotHeldReason(f.notHeldReason);
    setMeetingDate(f.meetingDate);
    setTotalAttendees(f.totalAttendees);
    setMemberAttendees(f.memberAttendees);
    setNewVisitorsCount(f.newVisitorsCount);
    setReturningVisitorsCount(f.returningVisitorsCount);
    setChildrenCount(f.childrenCount);
    setOfferingAmountThb(f.offeringAmountThb);
    setSummaryNotes(f.summaryNotes);
    setPrayerRequests(f.prayerRequests);
    setCareNeedsNotes(f.careNeedsNotes);
    setContent(f.content ?? EMPTY_CONTENT_STATE);
    setAttendanceMap(f.attendance);
  }

  // `silent` keeps the screen and its messages, for a refresh the person did not ask for.
  const loadGroupReport = useCallback(async (silent = false): Promise<string | null> => {
    if (!selectedGroupId) return null;
    const seq = ++seqRef.current;
    const key = `${period.id}:${selectedGroupId}`;
    void flushDraft();
    if (!silent) {
      setLoadState('loading');
      setStatusMessage(null);
      setBadge(null);
      setConflict(null);
      setLockedDraft(false);
    }

    const memberIds = membersRef.current.map((m) => m.id);
    const attendance: WebReportForm['attendance'] = {};
    for (const id of memberIds) attendance[id] = 'present';
    const blank: WebReportForm = {
      meetingHeld: true,
      notHeldReason: '',
      meetingDate: period.startDate,
      totalAttendees: memberIds.length,
      memberAttendees: memberIds.length,
      newVisitorsCount: 0,
      returningVisitorsCount: 0,
      childrenCount: 0,
      offeringAmountThb: '0',
      summaryNotes: '',
      prayerRequests: '',
      careNeedsNotes: '',
      content: EMPTY_CONTENT_STATE,
      attendance,
    };

    type Detail = {
      report: {
        status: string;
        isDraftHidden: boolean;
        meetingHeld: boolean | null;
        notHeldReason: string | null;
        meetingDate: string | null;
        totalAttendees: number;
        memberAttendees: number;
        newVisitorsCount: number;
        returningVisitorsCount: number;
        childrenCount: number;
        offeringAmountThb: string;
        summaryNotes: string | null;
        prayerRequests: string | null;
        careNeedsNotes: string | null;
        teachingTopic: string | null;
        scriptureRef: string | null;
        activities: { prayer?: boolean; fellowship?: boolean; other?: string | null } | null;
        locationText: string | null;
        atmosphereNotes: string | null;
        followupNeedsText: string | null;
        nextWeekPlan: string | null;
        supportNeededText: string | null;
        revisionReason: string | null;
        isBlocked: boolean;
        blockedReason: string | null;
        version: number;
      };
      attendanceRecords: Array<{ memberId: string; attendanceStatus: AttendanceStatusValue }>;
    } | null;

    let detail: Detail = null;
    let failure: unknown = null;
    try {
      detail = (await apiRequest<{ detail: Detail }>(`/api/v1/reports?periodId=${period.id}&groupId=${selectedGroupId}`)).detail;
    } catch (err) {
      failure = err;
    }
    // Read outside the try above: the device copy must be reachable without the server.
    const draft = canEditSelected ? await loadOfflineDraft(period.id, selectedGroupId, userId) : null;
    if (seq !== seqRef.current) return null; // an older answer must not land on a newer screen

    if (failure) {
      // Keep what is shown only if it really is this report; otherwise handle the failure below.
      if (silent && formKeyRef.current === key) return null;
      setStatusMessage(
        classifySaveError(failure) === 'network'
          ? 'โหลดข้อมูลจากระบบไม่ได้ กรุณาตรวจอินเทอร์เน็ต'
          : failure instanceof Error ? failure.message : 'โหลดข้อมูลรายงานไม่สำเร็จ'
      );
      if (!draft || classifySaveError(failure) !== 'network') {
        setLoadState('failed');
        return null;
      }
      const restored = fromDraftPayload(draft.payload, blank, memberIds);
      applyForm(restored.form);
      writtenRef.current = JSON.stringify(draft.payload);
      setVersion(restored.baseVersion);
      setReportStatus(listedStatusRef.current ?? 'not_submitted');
      setBaseline(null);
      setBadge({ kind: 'local', at: clock() });
      setFormKey(key);
      setLoadState('offline_draft');
      return null;
    }

    const r = detail?.report && !detail.report.isDraftHidden ? detail.report : null;
    let server = blank;
    if (r) {
      const marks = { ...attendance };
      for (const rec of detail!.attendanceRecords) marks[rec.memberId] = rec.attendanceStatus;
      server = {
        meetingHeld: r.meetingHeld ?? true,
        notHeldReason: r.notHeldReason ?? '',
        meetingDate: r.meetingDate || period.startDate,
        totalAttendees: r.totalAttendees,
        memberAttendees: r.memberAttendees,
        newVisitorsCount: r.newVisitorsCount,
        returningVisitorsCount: r.returningVisitorsCount,
        childrenCount: r.childrenCount,
        offeringAmountThb: String(r.offeringAmountThb ?? '0'),
        summaryNotes: r.summaryNotes ?? '',
        prayerRequests: r.prayerRequests ?? '',
        careNeedsNotes: r.careNeedsNotes ?? '',
        content: {
          teachingTopic: r.teachingTopic ?? '',
          scriptureRef: r.scriptureRef ?? '',
          actPrayer: Boolean(r.activities?.prayer),
          actFellowship: Boolean(r.activities?.fellowship),
          actOther: r.activities?.other ?? '',
          locationText: r.locationText ?? '',
          atmosphereNotes: r.atmosphereNotes ?? '',
          followupNeedsText: r.followupNeedsText ?? '',
          nextWeekPlan: r.nextWeekPlan ?? '',
          supportNeededText: r.supportNeededText ?? '',
        },
        attendance: marks,
      };
    }
    const status = detail?.report?.status ?? 'not_submitted';
    setReportStatus(status);
    setRevisionReason(r?.revisionReason ?? null);
    setIsBlocked(r?.isBlocked ?? false);
    setBlockedReason(r?.blockedReason ?? null);
    setVersion(r?.version);

    const restored = draft ? fromDraftPayload(draft.payload, server, memberIds) : null;
    const decision = decideDraft({
      hasDraft: Boolean(restored),
      same: restored ? sameAsServer(restored.form, server) : false,
      locked: ['submitted', 'under_review', 'approved'].includes(status),
      baseVersion: restored?.baseVersion,
      serverVersion: r?.version,
    });
    applyForm(decision === 'restore' ? restored!.form : server);
    setBaseline(server);
    setConflict(decision === 'conflict' ? restored : null);
    setLockedDraft(decision === 'locked');
    writtenRef.current = decision === 'restore' ? JSON.stringify(toDraftPayload(restored!.form, r?.version)) : '';
    if (decision === 'discard_same') await clearOfflineDraft(period.id, selectedGroupId, userId);
    if (decision === 'restore') {
      setBadge({ kind: 'local', at: clock() });
      setStatusMessage('กู้ข้อมูลที่กรอกค้างไว้ในเครื่องนี้แล้ว ยังไม่เข้าระบบ');
    }
    setFormKey(key);
    setLoadState('ready');
    return status;
  }, [period.id, period.startDate, selectedGroupId, canEditSelected, userId, flushDraft]);

  useEffect(() => {
    void loadGroupReport();
  }, [loadGroupReport]);

  // A newly listed member joins the list as present; marks already made are kept.
  useEffect(() => {
    const addMissing = (marks: WebReportForm['attendance']) => {
      const missing = groupMembers.filter((m) => !(m.id in marks));
      if (missing.length === 0) return marks;
      const next = { ...marks };
      for (const m of missing) next[m.id] = 'present';
      return next;
    };
    if (loadState !== 'ready' || formKey !== currentKey) return;
    setAttendanceMap(addMissing);
    setBaseline((b) => (b ? { ...b, attendance: addMissing(b.attendance) } : b));
  }, [groupMembers, loadState, formKey, currentKey]);

  // The status changed elsewhere (a refresh): reload only if nothing unsaved would be lost.
  const listedStatus = selectedGroup?.currentReport.status;
  const listedRef = useRef({ key: currentKey, status: listedStatus });
  useEffect(() => {
    const seen = listedRef.current;
    listedRef.current = { key: currentKey, status: listedStatus };
    // Another group or week is a normal load, not a status change.
    if (seen.key !== currentKey || seen.status === listedStatus) return;
    if (!dirtyRef.current) void loadGroupReport(true);
  }, [currentKey, listedStatus, loadGroupReport]);

  function buildPayload() {
    const validAttendance = meetingHeld
      ? groupMembers
          .filter((m) => attendanceMap[m.id] !== undefined)
          .map((m) => ({
            memberId: m.id,
            attendanceStatus: attendanceMap[m.id]!,
          }))
      : [];
    return {
      meetingHeld,
      notHeldReason: meetingHeld ? null : notHeldReason,
      meetingDate,
      totalAttendees: Number(totalAttendees) || 0,
      memberAttendees: Number(memberAttendees) || 0,
      newVisitorsCount: Number(newVisitorsCount) || 0,
      returningVisitorsCount: Number(returningVisitorsCount) || 0,
      childrenCount: Number(childrenCount) || 0,
      offeringAmountThb,
      summaryNotes,
      prayerRequests,
      careNeedsNotes,
      teachingTopic: content.teachingTopic,
      scriptureRef: content.scriptureRef,
      activities: { prayer: content.actPrayer, fellowship: content.actFellowship, other: content.actOther },
      locationText: content.locationText,
      atmosphereNotes: content.atmosphereNotes,
      followupNeedsText: content.followupNeedsText,
      nextWeekPlan: content.nextWeekPlan,
      supportNeededText: content.supportNeededText,
      attendance: validAttendance,
      ...(version !== undefined ? { expectedVersion: version } : {}),
    };
  }

  function handleToggleAttendance(
    memberId: string,
    status: AttendanceStatusValue
  ) {
    const next = { ...attendanceMap, [memberId]: status };
    setAttendanceMap(next);
    const presentCount = groupMembers.filter((m) => {
      const s = next[m.id];
      return s === 'present' || s === 'online';
    }).length;
    setMemberAttendees(presentCount);
    setTotalAttendees(
      presentCount +
        (Number(newVisitorsCount) || 0) +
        (Number(returningVisitorsCount) || 0)
    );
  }

  const isLocked = ['submitted', 'under_review', 'approved'].includes(reportStatus);
  const shown = formKey === currentKey && (loadState === 'ready' || loadState === 'offline_draft');
  const editable = canEditSelected && !isLocked && shown && !conflict && !lockedDraft;

  // The server says which step a sent report is on and who it waits for.
  const listed = workspace.reports.find((r) => r.groupId === selectedGroupId && r.periodId === period.id);
  const lockedNotice = !isLocked
    ? null
    : reportStatus === 'approved'
      ? 'รายงานนี้อนุมัติแล้ว จึงแก้ไขไม่ได้'
      : `ส่งรายงานแล้ว จึงแก้ไขไม่ได้ · ${(listed && waitingText(listed.workflow)) || 'รอผู้ตรวจรายงาน'}`;

  const form: WebReportForm = {
    meetingHeld, notHeldReason, meetingDate, totalAttendees, memberAttendees, newVisitorsCount,
    returningVisitorsCount, childrenCount, offeringAmountThb, summaryNotes, prayerRequests,
    careNeedsNotes, content, attendance: attendanceMap,
  };
  const snapshot = JSON.stringify(toDraftPayload(form, version));
  const dirty = editable && (baseline === null || !sameAsServer(form, baseline));
  dirtyRef.current = dirty;

  function draftRecord(): OfflineDraftRecord {
    return {
      key: buildDraftKey(period.id, selectedGroupId, userId),
      periodId: period.id,
      groupId: selectedGroupId,
      payload: JSON.parse(snapshot) as Record<string, unknown>,
      savedAt: new Date().toISOString(),
      synced: false,
    };
  }

  // Autosave to this device only. It never saves to the server and never submits (CD-01).
  useEffect(() => {
    if (!editable) return;
    if (!dirty) {
      pendingRef.current = null;
      if (writtenRef.current) {
        writtenRef.current = '';
        void clearOfflineDraft(period.id, selectedGroupId, userId);
        setBadge((b) => (b?.kind === 'server' ? b : null));
      }
      return;
    }
    if (snapshot === writtenRef.current) return;
    pendingRef.current = { record: draftRecord(), epoch: draftEpoch() };
    const timer = setTimeout(() => void flushDraft(), 500);
    return () => clearTimeout(timer);
    // draftRecord reads only values already listed here.
  }, [snapshot, dirty, editable, period.id, selectedGroupId, userId, flushDraft]);

  useEffect(() => {
    const flush = () => void flushDraft();
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', flush);
    return () => {
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', flush);
      flush(); // leaving the tab unmounts this screen
    };
  }, [flushDraft]);

  // Back online after opening from the device copy: read the server again (a GET, nothing is sent).
  useEffect(() => {
    if (isOnline && (loadState === 'offline_draft' || loadState === 'failed')) void loadGroupReport();
    // Only a change of connectivity should trigger this.
  }, [isOnline]);

  /** Keeps the device copy before a request, and says whether it really was kept. */
  async function keepLocal(): Promise<boolean> {
    pendingRef.current = { record: draftRecord(), epoch: draftEpoch() };
    return flushDraft();
  }

  async function markSaved() {
    pendingRef.current = null;
    writtenRef.current = '';
    setBaseline(form);
    await clearOfflineDraft(period.id, selectedGroupId, userId);
  }

  async function handleSaveDraft() {
    if (!editable) return;
    setSaving(true);
    setStatusMessage(null);
    const stored = await keepLocal();
    const body = { action: 'save_draft', periodId: period.id, groupId: selectedGroupId, payload: buildPayload() };

    try {
      const res = await apiRequest<{ report: { version: number; status: string } }>('/api/v1/reports', {
        method: 'POST',
        idempotencyKey: saveKeys.current.keyFor(body),
        body,
      });
      saveKeys.current.succeeded();
      await markSaved();
      setVersion(res.report.version);
      setReportStatus(res.report.status);
      listedRef.current = { key: currentKey, status: res.report.status as typeof listedStatus };
      setLoadState('ready');
      setBadge({ kind: 'server', at: clock() });
      setStatusMessage('บันทึกร่างรายงานเรียบร้อย (ฉบับร่างนี้เป็นส่วนตัว เฉพาะผู้นำกลุ่ม)');
      await onRefresh();
    } catch (err) {
      const kind = classifySaveError(err);
      setStatusMessage(saveErrorMessage(kind, err instanceof Error ? err.message : null, stored));
      if (kind === 'conflict' && stored) await loadGroupReport(true);
    } finally {
      setSaving(false);
    }
  }

  async function handleSubmitReport() {
    if (!editable || loadState !== 'ready') return;
    const payload = buildPayload();

    if (!meetingHeld && !notHeldReason.trim()) {
      setStatusMessage('กรุณาระบุเหตุผลที่งดประชุมก่อนส่งรายงาน');
      setStep(1);
      return;
    }

    if (meetingHeld) {
      const validSet = new Set<string>(['present', 'absent', 'leave', 'online']);
      const missingCount = groupMembers.filter((m) => !validSet.has(attendanceMap[m.id] ?? '')).length;
      if (groupMembers.length > 0 && (payload.attendance.length === 0 || missingCount > 0)) {
        setStatusMessage(
          `กรุณาเช็คชื่อสมาชิกในกลุ่มให้ครบทั้ง ${groupMembers.length} คน (ยังขาด ${missingCount} คน) ก่อนส่งรายงาน`
        );
        setStep(2);
        return;
      }

      const rawOffering = String(offeringAmountThb ?? '').trim();
      const offeringNum = rawOffering === '' ? 0 : Number(rawOffering);
      if (!Number.isFinite(offeringNum) || offeringNum < 0) {
        setStatusMessage('ยอดถวายทรัพย์ต้องเป็นตัวเลขตั้งแต่ 0 ขึ้นไป');
        setStep(2);
        return;
      }
    }

    setSubmitting(true);
    setStatusMessage(null);
    const stored = await keepLocal();
    const body = {
      action: 'submit',
      periodId: period.id,
      groupId: selectedGroupId,
      payload,
    };

    try {
      const res = await apiRequest<{
        report: {
          version: number;
          status: string;
          isBlocked: boolean;
          blockedReason: string | null;
        };
      }>('/api/v1/reports', {
        method: 'POST',
        // Same body again after a failure = same key, so the server replays instead of acting twice.
        idempotencyKey: submitKeys.current.keyFor(body),
        body,
      });
      submitKeys.current.succeeded();
      await markSaved();
      setVersion(res.report.version);
      setReportStatus(res.report.status);
      listedRef.current = { key: currentKey, status: res.report.status as typeof listedStatus };
      setBadge(null);
      setIsBlocked(res.report.isBlocked);
      setBlockedReason(res.report.blockedReason);
      setStatusMessage(
        res.report.isBlocked
          ? `ส่งรายงานแล้ว แต่ติดปัญหาส่งต่อ (${thaiLabel(res.report.blockedReason ?? '')}) ระบบแจ้งเตือนผู้ดูแลระบบแล้ว`
          : 'ส่งรายงานประจำสัปดาห์เรียบร้อยแล้ว! ขอบคุณที่ร่วมรับใช้'
      );
      await onRefresh();
    } catch (err) {
      const kind = classifySaveError(err);
      // With no reply the server may or may not hold it, so do not claim either.
      const head = kind === 'network' ? 'ยังยืนยันไม่ได้ว่าส่งสำเร็จ' : 'ยังไม่ได้ส่งรายงาน';
      setStatusMessage(`${head}: ${saveErrorMessage(kind, err instanceof Error ? err.message : null, stored)}`);
      // Read it again and compare (a lost reply).
      if (kind !== 'rejected' && stored) {
        const status = await loadGroupReport(true);
        if (status === 'submitted' || status === 'under_review' || status === 'approved') {
          setStatusMessage('ระบบได้รับรายงานของกลุ่มนี้แล้ว');
        }
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function useLocalDraft() {
    if (!conflict) return;
    applyForm(conflict.form);
    setConflict(null);
    setStatusMessage('ใช้ข้อมูลที่กรอกในเครื่องนี้แล้ว กด "บันทึกร่างส่วนตัว" เพื่อเข้าระบบ');
  }

  async function discardLocalDraft() {
    await clearOfflineDraft(period.id, selectedGroupId, userId);
    setConflict(null);
    setLockedDraft(false);
    setBadge(null);
    setStatusMessage('ใช้ข้อมูลในระบบแล้ว');
  }

  async function handleQuickVisitorSubmit(e: React.FormEvent) {
    e.preventDefault();
    setVisitorBusy(true);
    setVisitorError(null);
    try {
      await apiRequest('/api/v1/pastoral', {
        method: 'POST',
        body: {
          action: 'register_visitor',
          groupId: selectedGroupId,
          fullName: visitorName,
          nickname: visitorNickname || null,
          phoneE164: normalizeThaiPhone(visitorPhone),
          consentForContact: visitorConsent,
          visitType: 'new_visitor',
          visitedOn: meetingDate,
          createFollowUp: visitorFollowUp,
        },
      });
      setNewVisitorsCount((n) => n + 1);
      setTotalAttendees((t) => t + 1);
      setVisitorName('');
      setVisitorNickname('');
      setVisitorPhone('');
      setVisitorConsent(false);
      setShowVisitorForm(false);
      await onRefresh();
    } catch (err) {
      setVisitorError(err instanceof Error ? err.message : 'บันทึกผู้เยี่ยมไม่สำเร็จ');
    } finally {
      setVisitorBusy(false);
    }
  }

  const counterRows = [
    {
      label: 'ผู้เข้าร่วมทั้งหมด',
      value: totalAttendees,
      setter: setTotalAttendees,
      tone: 'bg-fm-accent-soft',
    },
    {
      label: 'สมาชิกประจำที่มา',
      value: memberAttendees,
      setter: (v: number) => {
        const diff = v - memberAttendees;
        setMemberAttendees(v);
        setTotalAttendees((t) => Math.max(0, t + diff));
      },
      tone: 'bg-fm-paper',
    },
    {
      label: 'ผู้เยี่ยมใหม่ (คน)',
      value: newVisitorsCount,
      setter: (v: number) => {
        const diff = v - newVisitorsCount;
        setNewVisitorsCount(v);
        setTotalAttendees((t) => Math.max(0, t + diff));
      },
      tone: 'bg-fm-info-soft',
    },
    {
      label: 'ผู้กลับมาเยี่ยม (คน)',
      value: returningVisitorsCount,
      setter: (v: number) => {
        const diff = v - returningVisitorsCount;
        setReturningVisitorsCount(v);
        setTotalAttendees((t) => Math.max(0, t + diff));
      },
      tone: 'bg-fm-warn-soft',
    },
  ];

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Studio Group Header */}
      <section className="fm-panel overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-fm-border px-4 py-4 sm:px-6">
          <h1 className="font-display text-2xl font-semibold sm:text-3xl">
            {selectedGroup?.nameTh ?? 'เลือกกลุ่มพันธกิจบ้าน'} · {formatPeriodLabel(period)}
          </h1>

          <div className="flex flex-wrap items-center gap-2">
            {isOnline ? (
              <span className="fm-sticker bg-fm-accent-soft text-fm-ink">
                <Wifi className="h-3.5 w-3.5" aria-hidden="true" />
                <span>เชื่อมต่อเน็ตปกติ</span>
              </span>
            ) : (
              <span className="fm-sticker bg-fm-warn text-fm-ink">
                <CloudOff className="h-3.5 w-3.5" aria-hidden="true" />
                <span>ไม่มีเน็ต (กรอกต่อได้ ระบบเก็บไว้ในเครื่องนี้)</span>
              </span>
            )}
            <StatusBadge status={reportStatus} isBlocked={isBlocked} />
          </div>
        </div>

        <div className="space-y-4 p-6">
          {shown && lockedNotice && (
            <p className="rounded-xl border border-fm-edge bg-fm-info-soft p-4 text-lg font-semibold text-fm-ink">
              {lockedNotice}
            </p>
          )}

          <div>
            <label
              htmlFor="fm-group-select"
              className="mb-1.5 block text-base font-semibold text-fm-ink"
            >
              เลือกกลุ่มพันธกิจบ้านของคุณ
            </label>
            <select
              id="fm-group-select"
              aria-label="เลือกกลุ่มพันธกิจบ้าน"
              value={selectedGroupId}
              onChange={(e) => setSelectedGroupId(e.target.value)}
              className="fm-input w-full text-lg font-semibold"
            >
              {(editableGroups.length > 0 ? editableGroups : workspace.groups).map((g) => {
                const statusLabel =
                  g.currentReport.status === 'approved'
                    ? 'อนุมัติแล้ว'
                    : g.currentReport.status === 'submitted'
                      ? 'ส่งแล้ว'
                      : g.currentReport.status === 'under_review'
                        ? 'กำลังตรวจ'
                        : g.currentReport.status === 'needs_revision'
                          ? 'รอแก้ไข'
                          : g.currentReport.status === 'draft'
                            ? 'ฉบับร่าง'
                            : 'ยังไม่ส่ง';
                return (
                  <option key={g.id} value={g.id}>
                    {shortName(g.nameTh)} — {statusLabel}
                  </option>
                );
              })}
            </select>
          </div>

          {!canEditSelected && (
            <div className="border-t border-fm-border pt-3 text-base font-bold text-fm-info">
              คุณกำลังดูกลุ่มนี้ในสิทธิ์ผู้ตรวจทาน/ผู้บริหาร (เฉพาะผู้นำกลุ่มของกลุ่มนี้เท่านั้นที่แก้ไขหรือบันทึกร่างได้)
            </div>
          )}

          {revisionReason && (
            <div className="flex items-start gap-3 rounded-xl border border-fm-edge bg-fm-warn-soft p-4 text-fm-ink">
              <AlertTriangle className="mt-0.5 h-6 w-6 shrink-0" aria-hidden="true" />
              <div>
                <div className="text-base font-semibold">
                  {reportStatus === 'needs_revision' || reportStatus === 'draft'
                    ? 'คำแนะนำให้แก้ไขเพิ่มเติมก่อนส่งอีกครั้ง'
                    : 'ประวัติ: เคยถูกส่งกลับด้วยเหตุผลนี้ และส่งใหม่แล้ว'}
                </div>
                <p className="mt-1 text-base font-medium">{revisionReason}</p>
              </div>
            </div>
          )}

          {isBlocked && (
            <div className="rounded-xl border border-fm-edge bg-fm-danger-soft p-4 text-fm-danger-ink">
              <div className="text-base font-semibold">
                รายงานนี้ติดปัญหาส่งต่อ ({thaiLabel(blockedReason ?? '')})
              </div>
              <p className="mt-1 text-base font-bold">
                ระบบแจ้งเตือนผู้ดูแลระบบเพื่อมอบหมายหัวหน้าบอดี้ที่ใช้งานได้แล้ว
              </p>
            </div>
          )}

          {statusMessage && step !== 3 && (
            <div role="status" className="rounded-xl border border-fm-edge bg-fm-accent-soft p-4 text-base font-semibold text-fm-ink">
              {statusMessage}
            </div>
          )}

          <div aria-live="polite" className="text-base font-semibold text-fm-ink">
            {badge?.kind === 'local' && `เก็บในเครื่องนี้แล้ว ${badge.at} น. — ยังไม่เข้าระบบ`}
            {badge?.kind === 'server' && !dirty && `บันทึกเข้าระบบแล้ว ${badge.at} น. — ยังไม่ส่ง`}
            {badge?.kind === 'local_failed' && 'เก็บในเครื่องไม่สำเร็จ กรุณากดบันทึกร่าง'}
          </div>

          {isOnline && dirty && badge?.kind === 'local' && loadState === 'ready' && (
            <button type="button" onClick={handleSaveDraft} disabled={saving} className="fm-btn fm-btn-secondary min-h-touch text-base">
              บันทึกเข้าระบบ
            </button>
          )}

          {conflict && (
            <div role="alert" className="space-y-3 rounded-xl border border-fm-edge bg-fm-warn-soft p-4 text-base text-fm-ink">
              <p className="font-semibold">
                ข้อมูลในเครื่องนี้ไม่ตรงกับในระบบ (ในระบบถูกแก้หลังจากที่คุณเริ่มกรอก) ตอนนี้แสดงข้อมูลในระบบ กรุณาเลือก
              </p>
              <div className="flex flex-col gap-2 sm:flex-row">
                <button type="button" onClick={useLocalDraft} className="fm-btn fm-btn-secondary min-h-touch text-base">
                  ใช้ที่กรอกในเครื่องนี้
                </button>
                <button type="button" onClick={discardLocalDraft} className="fm-btn fm-btn-secondary min-h-touch text-base">
                  ใช้ข้อมูลในระบบ
                </button>
              </div>
            </div>
          )}

          {lockedDraft && (
            <div role="alert" className="space-y-3 rounded-xl border border-fm-edge bg-fm-warn-soft p-4 text-base text-fm-ink">
              <p className="font-semibold">
                รายงานนี้ส่งแล้ว แก้ไม่ได้ ในเครื่องนี้ยังมีข้อมูลที่ต่างออกไปซึ่งไม่ได้ส่ง
              </p>
              <button
                type="button"
                onClick={() => {
                  if (window.confirm('ลบข้อมูลที่ค้างในเครื่องนี้ใช่หรือไม่')) void discardLocalDraft();
                }}
                className="fm-btn fm-btn-secondary min-h-touch text-base"
              >
                ลบร่างในเครื่อง
              </button>
            </div>
          )}

          {!shown && loadState !== 'failed' && (
            <p role="status" className="text-lg font-semibold text-fm-ink">กำลังโหลดรายงาน…</p>
          )}
          {loadState === 'failed' && (
            <button type="button" onClick={() => void loadGroupReport()} className="fm-btn fm-btn-secondary min-h-touch text-base">
              ลองโหลดอีกครั้ง
            </button>
          )}
        </div>
      </section>

      {/* Tactile 3-Step Switcher */}
      <div className="grid grid-cols-3 gap-3">
        {[
          { num: 1 as const, label: 'ขั้นที่ 1 · การประชุม' },
          { num: 2 as const, label: 'ขั้นที่ 2 · เช็คชื่อ & ยอด' },
          { num: 3 as const, label: 'ขั้นที่ 3 · คำอธิษฐาน & ส่ง' },
        ].map((item) => (
          <button
            key={item.num}
            type="button"
            onClick={() => setStep(item.num)}
            aria-current={step === item.num ? 'step' : undefined}
            className={`fm-btn min-h-[54px] px-1.5 text-base leading-snug sm:px-5 ${
              step === item.num ? 'fm-btn-primary' : 'fm-btn-secondary'
            }`}
          >
            <span>{item.label}</span>
          </button>
        ))}
      </div>

      {/* STEP 1: Meeting Status */}
      {shown && step === 1 && (
        <section className="fm-panel space-y-5 p-6">
          <h2 className="font-display text-2xl font-semibold text-fm-ink">
            ขั้นตอนที่ 1: สัปดาห์นี้กลุ่มของคุณจัดประชุมหรือไม่?
          </h2>

          <div className="grid gap-4 sm:grid-cols-2">
            <button
              type="button"
              disabled={!editable}
              onClick={() => setMeetingHeld(true)}
              aria-pressed={meetingHeld}
              className={`fm-btn min-h-[64px] text-lg ${
                meetingHeld ? 'fm-btn-primary' : 'fm-btn-secondary'
              }`}
            >
              <span>จัดประชุมกลุ่มตามปกติ</span>
            </button>
            <button
              type="button"
              disabled={!editable}
              onClick={() => setMeetingHeld(false)}
              aria-pressed={!meetingHeld}
              className={`fm-btn min-h-[64px] text-lg ${
                !meetingHeld ? 'bg-fm-warn text-fm-ink' : 'fm-btn-secondary'
              }`}
            >
              <span>งดประชุมสัปดาห์นี้</span>
            </button>
          </div>

          {!meetingHeld ? (
            <div>
              <label className="mb-1.5 block text-base font-semibold text-fm-ink">
                ระบุเหตุผลที่งดประชุม *
              </label>
              <textarea
                rows={3}
                disabled={!editable}
                aria-label="เหตุผลที่งดประชุม"
                value={notHeldReason}
                onChange={(e) => setNotHeldReason(e.target.value)}
                placeholder="เช่น สมาชิกร่วมงานบุญประเพณีชุมชน / ร่วมนมัสการรวมระดับบอดี้"
                className="fm-input w-full text-lg"
              />
            </div>
          ) : (
            <div>
              <label className="mb-1.5 block text-base font-semibold text-fm-ink">
                วันที่พบปะกลุ่มพันธกิจบ้าน
              </label>
              <input
                type="date"
                disabled={!editable}
                aria-label="วันที่พบปะกลุ่มพันธกิจบ้าน"
                value={meetingDate}
                onChange={(e) => setMeetingDate(e.target.value)}
                className="fm-input w-full text-lg font-bold"
              />
            </div>
          )}

          <div className="flex justify-end border-t border-fm-border pt-4">
            <button
              type="button"
              onClick={() => {
                if (!meetingHeld && !notHeldReason.trim()) {
                  setStatusMessage('กรุณาระบุเหตุผลที่งดประชุมก่อนดำเนินการต่อ');
                  return;
                }
                setStatusMessage(null);
                setStep(meetingHeld ? 2 : 3);
              }}
              className="fm-btn fm-btn-secondary min-h-[54px] whitespace-nowrap px-6 text-lg"
            >
              <span>{meetingHeld ? 'ถัดไป: เช็คชื่อและผู้เยี่ยม' : 'ถัดไป: สรุปและส่งรายงาน'}</span>
              <ArrowRight className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </section>
      )}

      {/* STEP 2: Attendance & Tactile Steppers */}
      {shown && step === 2 && (
        <section className="fm-panel overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-fm-border px-6 py-4">
            <h2 className="font-display text-2xl font-semibold text-fm-ink">
              ขั้นตอนที่ 2: เช็คชื่อสมาชิกและแตะนับผู้เยี่ยม
            </h2>
            {canEditSelected && loadState === 'ready' && (
              <button
                type="button"
                onClick={() => setShowVisitorForm((v) => !v)}
                className="fm-btn fm-btn-primary text-base"
              >
                <UserPlus className="h-5 w-5" aria-hidden="true" />
                <span>+ ลงทะเบียนผู้เยี่ยมใหม่</span>
              </button>
            )}
          </div>

          <div className="space-y-6 p-6">
            {showVisitorForm && (
              <form
                onSubmit={handleQuickVisitorSubmit}
                className="space-y-4 rounded-xl border border-fm-edge bg-fm-canvas p-5"
              >
                <h3 className="font-display text-lg font-semibold text-fm-ink">
                  ลงทะเบียนผู้เยี่ยมใหม่ในกลุ่ม
                </h3>
                {visitorError && (
                  <div className="rounded-lg border border-fm-edge bg-fm-danger-soft p-3 text-base font-bold text-fm-danger-ink">
                    {visitorError}
                  </div>
                )}
                <div className="grid gap-3 sm:grid-cols-2">
                  <input
                    type="text"
                    required
                    aria-label="ชื่อ-นามสกุลผู้เยี่ยม"
                    value={visitorName}
                    onChange={(e) => setVisitorName(e.target.value)}
                    placeholder="ชื่อ-นามสกุลผู้เยี่ยม *"
                    className="fm-input"
                  />
                  <input
                    type="text"
                    aria-label="ชื่อเล่นผู้เยี่ยม"
                    value={visitorNickname}
                    onChange={(e) => setVisitorNickname(e.target.value)}
                    placeholder="ชื่อเล่น (ถ้ามี)"
                    className="fm-input"
                  />
                  <input
                    type="tel"
                    aria-label="เบอร์โทรผู้เยี่ยม"
                    value={visitorPhone}
                    onChange={(e) => setVisitorPhone(e.target.value)}
                    placeholder="เบอร์โทร เช่น 081-234-5678"
                    className="fm-input sm:col-span-2"
                  />
                </div>
                <label className="flex min-h-[48px] cursor-pointer items-center gap-3 rounded-xl border border-fm-edge bg-white px-4 py-2 text-base font-bold">
                  <input
                    type="checkbox"
                    checked={visitorConsent}
                    onChange={(e) => setVisitorConsent(e.target.checked)}
                    className="h-5 w-5 accent-fm-accent"
                  />
                  <span>
                    ผู้เยี่ยมยินยอมให้เก็บเบอร์โทรเพื่อติดต่อเยี่ยมเยียน
                  </span>
                </label>
                <label className="flex min-h-[48px] cursor-pointer items-center gap-3 text-base font-bold text-fm-ink">
                  <input
                    type="checkbox"
                    checked={visitorFollowUp}
                    onChange={(e) => setVisitorFollowUp(e.target.checked)}
                    className="h-5 w-5 accent-fm-accent"
                  />
                  <span>สร้างงานเยี่ยมติดตามอัตโนมัติ</span>
                </label>
                <button
                  type="submit"
                  disabled={visitorBusy}
                  className="fm-btn fm-btn-secondary text-base"
                >
                  <span>{visitorBusy ? 'กำลังบันทึก...' : 'บันทึกผู้เยี่ยมใหม่เข้ากลุ่ม'}</span>
                </button>
              </form>
            )}

            {meetingHeld && (
              <>
                {/* Member Attendance Ledger */}
                <div className="divide-y divide-fm-border rounded-xl border border-fm-edge bg-white">
                  {groupMembers.map((m) => {
                    const status = attendanceMap[m.id] ?? 'present';
                    return (
                      <div
                        key={m.id}
                        className="flex flex-col justify-between gap-3 px-4 py-3.5 sm:flex-row sm:items-center"
                      >
                        <div className="text-lg font-semibold text-fm-ink">
                          {m.fullName}
                        </div>
                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                          {(['present', 'absent', 'leave', 'online'] as const).map((opt) => (
                            <button
                              key={opt}
                              type="button"
                              aria-pressed={status === opt}
                              disabled={!editable}
                              onClick={() => handleToggleAttendance(m.id, opt)}
                              className={`min-h-[48px] min-w-[78px] rounded-xl border border-fm-edge px-3 text-base font-semibold transition ${
                                status === opt
                                  ? opt === 'present'
                                    ? 'bg-fm-accent-soft text-fm-ink shadow-[2px_2px_0px_#141413]'
                                    : opt === 'absent'
                                    ? 'bg-fm-danger text-white shadow-[2px_2px_0px_#141413]'
                                    : 'bg-fm-warn text-fm-ink shadow-[2px_2px_0px_#141413]'
                                  : 'bg-fm-canvas text-fm-ink-secondary'
                              }`}
                            >
                              {opt === 'present' ? 'มา' : opt === 'absent' ? 'ขาด' : opt === 'leave' ? 'ลา' : 'ออนไลน์'}
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Tactile Counter Deck */}
                <div className="grid gap-4 sm:grid-cols-2">
                  {counterRows.map((item) => (
                    <div
                      key={item.label}
                      className={`flex items-center justify-between gap-3 rounded-xl border border-fm-edge p-4 ${item.tone}`}
                    >
                      <div>
                        <label className="block text-base font-semibold text-fm-ink">
                          {item.label}
                        </label>
                        <input
                          type="number"
                          min={0}
                          aria-label={item.label}
                          disabled={!editable}
                          value={item.value}
                          onChange={(e) => item.setter(Math.max(0, Number(e.target.value)))}
                          className="tabular-nums mt-1 w-24 rounded-lg border border-fm-edge bg-fm-paper px-2.5 py-1 tabular-nums text-2xl font-semibold text-fm-ink"
                        />
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          aria-label={`ลด ${item.label}`}
                          disabled={!editable || item.value <= 0}
                          onClick={() => item.setter(Math.max(0, item.value - 1))}
                          className="fm-btn fm-btn-secondary min-h-[48px] min-w-[48px] p-0"
                        >
                          <Minus className="h-5 w-5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          aria-label={`เพิ่ม ${item.label}`}
                          disabled={!editable}
                          onClick={() => item.setter(item.value + 1)}
                          className="fm-btn fm-btn-secondary min-h-[48px] min-w-[48px] p-0"
                        >
                          <Plus className="h-5 w-5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Children Count & Offering Amount */}
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="rounded-xl border border-fm-edge bg-fm-paper p-4">
                    <label
                      htmlFor="fm-children-count"
                      className="block text-base font-semibold text-fm-ink"
                    >
                      จำนวนเด็กที่เข้าร่วม (คน)
                    </label>
                    <input
                      id="fm-children-count"
                      type="number"
                      min={0}
                      disabled={!editable}
                      value={childrenCount}
                      onChange={(e) => setChildrenCount(Math.max(0, Number(e.target.value)))}
                      className="fm-input tabular-nums mt-1.5 w-full tabular-nums text-xl font-semibold"
                    />
                  </div>
                  <div className="rounded-xl border border-fm-edge bg-fm-paper p-4">
                    <label
                      htmlFor="fm-offering-thb"
                      className="block text-base font-semibold text-fm-ink"
                    >
                      ยอดถวายทรัพย์ประจำสัปดาห์ (บาท)
                    </label>
                    <input
                      id="fm-offering-thb"
                      type="number"
                      min={0}
                      step="1"
                      disabled={!editable}
                      value={offeringAmountThb}
                      onChange={(e) => setOfferingAmountThb(e.target.value)}
                      className="fm-input tabular-nums mt-1.5 w-full tabular-nums text-xl font-semibold"
                    />
                  </div>
                </div>
              </>
            )}

            {!meetingHeld && (
              <div className="rounded-xl border border-fm-edge bg-fm-warn p-4 text-base font-semibold text-fm-ink">
                สัปดาห์นี้เลือกงดประชุม ({notHeldReason || 'ระบุเหตุผลแล้ว'}) — ไม่ต้องเช็คชื่อสมาชิก กดถัดไปเพื่อส่งรายงานได้เลย
              </div>
            )}

            <div className="flex justify-between border-t border-fm-border pt-4">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="fm-btn fm-btn-secondary min-h-[54px] px-5 text-lg"
              >
                <ArrowLeft className="h-5 w-5" aria-hidden="true" />
                <span>ย้อนกลับ</span>
              </button>
              <button
                type="button"
                onClick={() => setStep(3)}
                className="fm-btn fm-btn-secondary min-h-[54px] px-6 text-lg"
              >
                <span>ถัดไป: คำอธิษฐานและส่งรายงาน</span>
                <ArrowRight className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </section>
      )}

      {/* STEP 3: Prayer, Quick Vibe Chips & Submit */}
      {shown && step === 3 && (
        <section className="fm-panel space-y-5 p-6">
          <h2 className="font-display text-2xl font-semibold text-fm-ink">
            ขั้นตอนที่ 3: บันทึกคำอธิษฐาน การอภิบาล และกดส่งรายงาน
          </h2>

          {meetingHeld && (
            <div className="grid gap-4 md:grid-cols-2">
              {(
                [
                  ['teachingTopic', 'หัวข้อที่สอนหรือแบ่งปัน', 300],
                  ['scriptureRef', 'พระคัมภีร์ที่ใช้ (ถ้ามี)', 200],
                  ['locationText', 'สถานที่ประชุม', 500],
                ] as const
              ).map(([key, label, max]) => (
                <label key={key} className="flex flex-col gap-1 text-lg font-bold text-[#141413]">
                  {label}
                  <input
                    className="fm-input w-full min-w-0 min-h-[48px] text-lg"
                    maxLength={max}
                    disabled={!canEditSelected || isLocked}
                    value={content[key]}
                    onChange={(e) => setContent((c) => ({ ...c, [key]: e.target.value }))}
                  />
                </label>
              ))}
              <fieldset className="space-y-2" disabled={!canEditSelected || isLocked}>
                <legend className="text-lg font-bold text-[#141413]">กิจกรรมที่ทำ</legend>
                <label className="flex min-h-[48px] items-center gap-3 text-lg font-bold">
                  <input type="checkbox" className="h-6 w-6" checked={content.actPrayer} onChange={(e) => setContent((c) => ({ ...c, actPrayer: e.target.checked }))} />
                  อธิษฐานร่วมกัน
                </label>
                <label className="flex min-h-[48px] items-center gap-3 text-lg font-bold">
                  <input type="checkbox" className="h-6 w-6" checked={content.actFellowship} onChange={(e) => setContent((c) => ({ ...c, actFellowship: e.target.checked }))} />
                  สามัคคีธรรมและรับประทานอาหารร่วมกัน
                </label>
                <input className="fm-input w-full min-w-0 min-h-[48px] text-lg" maxLength={300} placeholder="กิจกรรมอื่น ๆ (ถ้ามี)" aria-label="กิจกรรมอื่น ๆ" value={content.actOther} onChange={(e) => setContent((c) => ({ ...c, actOther: e.target.value }))} />
              </fieldset>
              {(
                [
                  ['atmosphereNotes', 'บรรยากาศการประชุม'],
                  ['followupNeedsText', 'เรื่องที่ต้องการติดตามต่อ'],
                  ['nextWeekPlan', 'แผนสัปดาห์หน้า'],
                  ['supportNeededText', 'สิ่งที่ต้องการให้ช่วย'],
                ] as const
              ).map(([key, label]) => (
                <label key={key} className="flex flex-col gap-1 text-lg font-bold text-[#141413]">
                  {label}
                  <textarea
                    rows={3}
                    className="fm-input w-full min-w-0 text-lg"
                    maxLength={2000}
                    disabled={!canEditSelected || isLocked}
                    value={content[key]}
                    onChange={(e) => setContent((c) => ({ ...c, [key]: e.target.value }))}
                  />
                </label>
              ))}
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-base font-semibold text-fm-ink">
              สรุปบรรยากาศและการแบ่งปันในกลุ่ม
            </label>
            {editable && (
              <div className="mb-2 flex flex-wrap gap-2">
                {QUICK_SUMMARY_CHIPS.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() =>
                      setSummaryNotes((prev) => (prev ? `${prev} · ${chip}` : chip))
                    }
                    className="min-h-[48px] rounded-full border border-fm-edge bg-fm-paper-tint px-4 py-1 text-base font-semibold text-fm-ink transition hover:bg-fm-accent-soft"
                  >
                    <Sparkles className="mr-1 inline h-3 w-3" aria-hidden="true" />
                    + {chip}
                  </button>
                ))}
              </div>
            )}
            <textarea
              rows={3}
              disabled={!editable}
              aria-label="สรุปการพบปะกลุ่ม"
              value={summaryNotes}
              onChange={(e) => setSummaryNotes(e.target.value)}
              placeholder="สรุปสิ่งดีที่เกิดขึ้นในกลุ่มสัปดาห์นี้..."
              className="fm-input w-full text-lg"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-base font-semibold text-fm-ink">
              หัวข้ออธิษฐานและการหนุนใจ
            </label>
            {editable && (
              <div className="mb-2 flex flex-wrap gap-2">
                {QUICK_PRAYER_CHIPS.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() =>
                      setPrayerRequests((prev) => (prev ? `${prev} · ${chip}` : chip))
                    }
                    className="min-h-[48px] rounded-full border border-fm-edge bg-fm-info-soft px-4 py-1 text-base font-semibold text-fm-ink transition hover:bg-fm-accent-soft hover:text-fm-ink"
                  >
                    + {chip}
                  </button>
                ))}
              </div>
            )}
            <textarea
              rows={2}
              disabled={!editable}
              aria-label="คำอธิษฐาน"
              value={prayerRequests}
              onChange={(e) => setPrayerRequests(e.target.value)}
              placeholder="เช่น อธิษฐานเผื่อสุขภาพสมาชิก..."
              className="fm-input w-full text-lg"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-base font-semibold text-fm-ink">
              ความต้องการการเยี่ยมเยียน / การอภิบาลเร่งด่วน
            </label>
            <textarea
              rows={2}
              disabled={!editable}
              aria-label="ความต้องการการเยี่ยมเยียนหรือการอภิบาลเร่งด่วน"
              value={careNeedsNotes}
              onChange={(e) => setCareNeedsNotes(e.target.value)}
              placeholder="ระบุหากต้องการหัวหน้าแคร์หรือศิษยาภิบาลร่วมเยี่ยม..."
              className="fm-input w-full text-lg"
            />
          </div>

          {statusMessage && (
            <div role="status" className="rounded-xl border border-fm-edge bg-fm-accent-soft p-4 text-base font-semibold text-fm-ink">
              {statusMessage}
            </div>
          )}

          <div className="flex flex-col gap-3 border-t border-fm-border pt-4 sm:flex-row sm:justify-between">
            <button
              type="button"
              disabled={!editable || saving}
              onClick={handleSaveDraft}
              className="fm-btn fm-btn-secondary min-h-[56px] px-5 text-lg"
            >
              <Save className="h-5 w-5" aria-hidden="true" />
              <span>
                {saving
                  ? 'กำลังบันทึกร่าง...'
                  : 'บันทึกร่างส่วนตัว'}
              </span>
            </button>

            <button
              type="button"
              disabled={!editable || loadState !== 'ready' || submitting}
              onClick={() => setReviewing(true)}
              className="fm-btn fm-btn-primary min-h-[56px] px-7 text-lg"
            >
              <Send className="h-5 w-5" aria-hidden="true" />
              <span>
                {submitting
                  ? 'กำลังส่งรายงาน...'
                  : isLocked
                  ? 'ส่งรายงานแล้ว'
                  : 'ตรวจทานก่อนส่ง'}
              </span>
            </button>
          </div>
        </section>
      )}
      {reviewing && editable && loadState === 'ready' && (
        <ReviewSubmitDialog
          title={`${selectedGroup?.nameTh ?? ''} · ${formatPeriodLabel(period)}`}
          payload={buildPayload() as React.ComponentProps<typeof ReviewSubmitDialog>["payload"]}
          onCancel={closeReview}
          onConfirm={() => {
            setReviewing(false);
            void handleSubmitReport();
          }}
        />
      )}
    </div>
  );
}
