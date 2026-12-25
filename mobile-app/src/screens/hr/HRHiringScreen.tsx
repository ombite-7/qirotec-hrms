import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  CheckCircleIcon,
  CloseIcon,
  EditIcon,
  MailIcon,
  PlusIcon,
  SearchIcon,
  UploadIcon,
  UsersIcon,
} from '../../components/common/AppIcons';
import {
  assignHRInterviewersApi,
  createHRHiringCandidateApi,
  getHREligibleInterviewersApi,
  getHRHiringCandidatesApi,
  getHRHiringVacanciesApi,
  parseHRResumeApi,
  sendHRHiringEmailApi,
  updateHRHiringCandidateApi,
} from '../../services/api/hrApi';
import {
  DEFAULT_HIRING_POSITIONS,
  HRHiringCandidate,
  HRHiringStatus,
  HRHiringVacancy,
  HRInterviewerOption,
  HR_HIRING_STATUSES,
  summarizeHRDecisions,
} from '../../services/mockHRService';
import { colors } from '../../theme/colors';
import { getTodayISTKey } from '../../utils/dateUtils';
import { createThemedStyles } from '../../theme/themedStyles';

interface HRHiringScreenProps {
  onShowToast: (type: 'success' | 'error' | 'info', message: string) => void;
  getCandidatesFn?: () => Promise<HRHiringCandidate[]>;
  getVacanciesFn?: () => Promise<HRHiringVacancy[]>;
  getInterviewersFn?: () => Promise<HRInterviewerOption[]>;
  parseResumeFn?: (fileName: string) => Promise<{
    fileName: string;
    name: string;
    email: string;
    phone: string;
    notes: string;
  }>;
  createCandidateFn?: typeof createHRHiringCandidateApi;
  updateCandidateFn?: typeof updateHRHiringCandidateApi;
  assignInterviewersFn?: typeof assignHRInterviewersApi;
  sendEmailFn?: typeof sendHRHiringEmailApi;
}

const SOURCES: HRHiringCandidate['source'][] = [
  'LinkedIn',
  'Naukri',
  'Referral',
  'Career Portal',
  'Other',
];

const getDecisionStyle = (decision: string) => {
  if (decision === 'Selected') return { bg: '#ECFDF5', text: '#15803D' };
  if (decision === 'Rejected') return { bg: colors.dangerBg, text: colors.dangerText };
  if (decision === 'On Hold') return { bg: '#FFFBEB', text: '#B45309' };
  return { bg: colors.background, text: colors.textSecondary };
};

export const HRHiringScreen: React.FC<HRHiringScreenProps> = ({
  onShowToast,
  getCandidatesFn = getHRHiringCandidatesApi,
  getVacanciesFn = getHRHiringVacanciesApi,
  getInterviewersFn = getHREligibleInterviewersApi,
  parseResumeFn = parseHRResumeApi,
  createCandidateFn = createHRHiringCandidateApi,
  updateCandidateFn = updateHRHiringCandidateApi,
  assignInterviewersFn = assignHRInterviewersApi,
  sendEmailFn = sendHRHiringEmailApi,
}) => {
  const styles = getStyles();
  const [candidates, setCandidates] = useState<HRHiringCandidate[]>([]);
  const [vacancies, setVacancies] = useState<HRHiringVacancy[]>([]);
  const [interviewers, setInterviewers] = useState<HRInterviewerOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState('');

  const [activeView, setActiveView] = useState<'candidates' | 'vacancies'>('candidates');
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [sourceFilter, setSourceFilter] = useState('All');

  // Add / Edit Candidate modal
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<HRHiringCandidate | null>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState<string>(DEFAULT_HIRING_POSITIONS[0]);
  const [source, setSource] = useState<HRHiringCandidate['source']>('LinkedIn');
  const [status, setStatus] = useState<HRHiringStatus>('New');
  const [interviewDate, setInterviewDate] = useState(getTodayISTKey());
  const [resumeName, setResumeName] = useState('');
  const [notes, setNotes] = useState('');
  const [selectedInterviewerIds, setSelectedInterviewerIds] = useState<string[]>([]);
  const [parsingResume, setParsingResume] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  // Assign Interviewers modal
  const [assignTarget, setAssignTarget] = useState<HRHiringCandidate | null>(null);
  const [assignIds, setAssignIds] = useState<string[]>([]);

  // Decision Summary / Details modal
  const [detailTarget, setDetailTarget] = useState<HRHiringCandidate | null>(null);

  // Email modal
  const [emailTarget, setEmailTarget] = useState<HRHiringCandidate | null>(null);
  const [emailSubject, setEmailSubject] = useState('');
  const [emailBody, setEmailBody] = useState('');
  const [sendingEmail, setSendingEmail] = useState(false);

  const loadData = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setLoadError('');
      try {
        const [candList, vacList, intList] = await Promise.all([
          getCandidatesFn(),
          getVacanciesFn(),
          getInterviewersFn(),
        ]);
        setCandidates(candList);
        setVacancies(vacList);
        setInterviewers(intList);
      } catch (err: any) {
        const msg = err?.message || 'Failed to load hiring data';
        setLoadError(msg);
        onShowToast('error', msg);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [getCandidatesFn, getInterviewersFn, getVacanciesFn, onShowToast],
  );

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredCandidates = useMemo(() => {
    const q = search.trim().toLowerCase();
    return candidates.filter(c => {
      if (q) {
        const match =
          c.name.toLowerCase().includes(q) ||
          c.email.toLowerCase().includes(q) ||
          c.role.toLowerCase().includes(q);
        if (!match) return false;
      }
      if (roleFilter !== 'All' && c.role !== roleFilter) return false;
      if (statusFilter !== 'All' && c.status !== statusFilter) return false;
      if (sourceFilter !== 'All' && c.source !== sourceFilter) return false;
      return true;
    });
  }, [candidates, search, roleFilter, statusFilter, sourceFilter]);

  const roleOptions = useMemo(() => {
    const unique = Array.from(new Set(candidates.map(c => c.role)));
    return ['All', ...unique];
  }, [candidates]);

  const hasFilters = Boolean(
    search.trim() ||
      roleFilter !== 'All' ||
      statusFilter !== 'All' ||
      sourceFilter !== 'All',
  );

  const handleClearFilters = () => {
    setSearch('');
    setRoleFilter('All');
    setStatusFilter('All');
    setSourceFilter('All');
  };

  const openAddModal = (presetRole?: string) => {
    setEditing(null);
    setName('');
    setEmail('');
    setPhone('');
    setRole(presetRole || DEFAULT_HIRING_POSITIONS[0]);
    setSource('LinkedIn');
    setStatus('New');
    setInterviewDate(getTodayISTKey());
    setResumeName('');
    setNotes('');
    setSelectedInterviewerIds([]);
    setFormError('');
    setFormOpen(true);
  };

  const openEditModal = (c: HRHiringCandidate) => {
    setEditing(c);
    setName(c.name);
    setEmail(c.email);
    setPhone(c.phone);
    setRole(c.role);
    setSource(c.source);
    setStatus(c.status);
    setInterviewDate(c.interviewDate || getTodayISTKey());
    setResumeName(c.resumeName || '');
    setNotes(c.notes || '');
    setSelectedInterviewerIds(c.assignedInterviewerIds);
    setFormError('');
    setFormOpen(true);
  };

  const handleParseResume = async () => {
    setParsingResume(true);
    try {
      const parsed = await parseResumeFn('');
      if (!parsed.fileName) {
        return;
      }
      setResumeName(parsed.fileName);
      if (!name.trim() && parsed.name) setName(parsed.name);
      if (!email.trim() && parsed.email) setEmail(parsed.email);
      if (!phone.trim() && parsed.phone) setPhone(parsed.phone);
      if (parsed.notes) setNotes(parsed.notes);
      onShowToast('success', 'Resume parsed — candidate fields auto-filled');
    } catch (err: any) {
      onShowToast('error', err?.message || 'Failed to parse resume');
    } finally {
      setParsingResume(false);
    }
  };

  const toggleSelection = (list: string[], id: string, setter: (v: string[]) => void) => {
    if (list.includes(id)) setter(list.filter(item => item !== id));
    else setter([...list, id]);
  };

  const handleSaveCandidate = async () => {
    setFormError('');
    if (!name.trim() || !email.trim()) {
      setFormError('Candidate name and email are required.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setFormError('Enter a valid email address.');
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        await updateCandidateFn(editing._id, {
          name: name.trim(),
          email: email.trim(),
          phone: phone.trim(),
          role,
          source,
          status,
          interviewDate,
          notes: notes.trim(),
          assignedInterviewerIds: selectedInterviewerIds,
        });
        onShowToast('success', `${name.trim()} updated`);
      } else {
        await createCandidateFn({
          name: name.trim(),
          email: email.trim(),
          phone: phone.trim(),
          role,
          source,
          status,
          interviewDate,
          resumeName: resumeName || undefined,
          notes: notes.trim(),
          assignedInterviewerIds: selectedInterviewerIds,
        });
        onShowToast('success', `${name.trim()} added to pipeline`);
      }
      setFormOpen(false);
      await loadData(true);
    } catch (err: any) {
      setFormError(err?.message || 'Unable to save candidate.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveInterviewers = async () => {
    if (!assignTarget) return;
    try {
      await assignInterviewersFn(assignTarget._id, assignIds);
      onShowToast('success', `Interviewers updated for ${assignTarget.name}`);
      setAssignTarget(null);
      await loadData(true);
    } catch (err: any) {
      onShowToast('error', err?.message || 'Failed to assign interviewers');
    }
  };

  const openEmailModal = (c: HRHiringCandidate) => {
    setEmailTarget(c);
    setEmailSubject(`Update on your ${c.role} application — QiroTech`);
    setEmailBody(
      `Dear ${c.name},\n\nThank you for interviewing for the ${c.role} position at QiroTech Innovation Pvt. Ltd. Our HR team will share the next steps shortly.\n\nWarm regards,\nHR Team`,
    );
  };

  const handleSendEmail = async () => {
    if (!emailTarget) return;
    if (!emailSubject.trim()) {
      onShowToast('error', 'Subject is required');
      return;
    }
    setSendingEmail(true);
    try {
      await sendEmailFn(emailTarget._id, emailSubject, emailBody);
      onShowToast('success', `Email sent to ${emailTarget.email}`);
      setEmailTarget(null);
      await loadData(true);
    } catch (err: any) {
      onShowToast('error', err?.message || 'Failed to send email');
    } finally {
      setSendingEmail(false);
    }
  };

  const scheduledCount = candidates.filter(c => c.status === 'Interview Scheduled').length;
  const selectedCount = candidates.filter(c => c.status === 'Selected').length;
  const openVacancies = vacancies.filter(v => v.status === 'Open').length;

  return (
    <View style={styles.container}>
      <ScrollView
keyboardShouldPersistTaps="handled"
keyboardDismissMode="on-drag"
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadData(true)}
            tintColor={colors.primary}
          />
        }
      >
        {/* KPI Strip */}
        <View style={styles.kpiRow}>
          <View style={styles.kpiCard}>
            <Text style={styles.kpiVal}>{candidates.length}</Text>
            <Text style={styles.kpiLabel}>Candidates</Text>
          </View>
          <View style={styles.kpiCard}>
            <Text style={styles.kpiVal}>{scheduledCount}</Text>
            <Text style={styles.kpiLabel}>Interviews</Text>
          </View>
          <View style={[styles.kpiCard, styles.kpiGreen]}>
            <Text style={[styles.kpiVal, styles.textGreen]}>{selectedCount}</Text>
            <Text style={[styles.kpiLabel, styles.textGreen]}>Selected</Text>
          </View>
          <View style={styles.kpiCard}>
            <Text style={styles.kpiVal}>{openVacancies}</Text>
            <Text style={styles.kpiLabel}>Vacancies</Text>
          </View>
        </View>

        {/* Sub-view Switcher + Add */}
        <View style={styles.topActions}>
          <View style={styles.segmented}>
            {(['candidates', 'vacancies'] as const).map(view => (
              <TouchableOpacity
                key={view}
                onPress={() => setActiveView(view)}
                style={[styles.segBtn, activeView === view && styles.segBtnActive]}
              >
                <Text
                  style={[
                    styles.segText,
                    activeView === view && styles.segTextActive,
                  ]}
                >
                  {view === 'candidates' ? 'Candidates' : 'Open Vacancies'}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          <TouchableOpacity
            onPress={() => openAddModal()}
            testID="hr-hiring-add-btn"
            style={styles.addBtn}
          >
            <PlusIcon size={16} color="#FFFFFF" />
            <Text style={styles.addBtnText}>Add</Text>
          </TouchableOpacity>
        </View>

        {activeView === 'candidates' ? (
          <>
            <View style={styles.searchBox}>
              <SearchIcon size={16} color={colors.textMuted} />
              <TextInput
                value={search}
                onChangeText={setSearch}
                placeholder="Search candidate name, email or role..."
                placeholderTextColor={colors.textMuted}
                testID="hr-hiring-search"
                style={styles.searchInput}
              />
              {search.length > 0 && (
                <TouchableOpacity onPress={() => setSearch('')}>
                  <CloseIcon size={16} color={colors.textMuted} />
                </TouchableOpacity>
              )}
            </View>

            {hasFilters && (
              <View style={styles.clearFilterRow}>
                <Text style={styles.filterCountText}>
                  {filteredCandidates.length} matching candidate(s)
                </Text>
                <TouchableOpacity
                  onPress={handleClearFilters}
                  testID="hr-hiring-clear-filters"
                >
                  <Text style={styles.clearFilterLink}>Clear Filters</Text>
                </TouchableOpacity>
              </View>
            )}

            <ScrollView
keyboardShouldPersistTaps="handled"
keyboardDismissMode="on-drag"
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterRow}
            >
              {['All', ...HR_HIRING_STATUSES].map(st => (
                <TouchableOpacity
                  key={st}
                  onPress={() => setStatusFilter(st)}
                  style={[styles.chip, statusFilter === st && styles.chipActive]}
                >
                  <Text
                    style={[
                      styles.chipText,
                      statusFilter === st && styles.chipTextActive,
                    ]}
                  >
                    {st}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <ScrollView
keyboardShouldPersistTaps="handled"
keyboardDismissMode="on-drag"
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterRow}
            >
              {roleOptions.map(r => (
                <TouchableOpacity
                  key={r}
                  onPress={() => setRoleFilter(r)}
                  style={[styles.chip, roleFilter === r && styles.chipSecondary]}
                >
                  <Text
                    style={[
                      styles.chipText,
                      roleFilter === r && styles.chipSecondaryText,
                    ]}
                  >
                    {r === 'All' ? 'All Roles' : r}
                  </Text>
                </TouchableOpacity>
              ))}
              {SOURCES.map(src => {
                const active = sourceFilter === src;
                return (
                  <TouchableOpacity
                    key={src}
                    onPress={() => setSourceFilter(active ? 'All' : src)}
                    style={[styles.chip, active && styles.chipSecondary]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        active && styles.chipSecondaryText,
                      ]}
                    >
                      {src}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {loading ? (
              <View style={styles.stateBox}>
                <ActivityIndicator size="large" color={colors.primary} />
                <Text style={styles.stateText}>Loading candidates...</Text>
              </View>
            ) : loadError ? (
              <View style={styles.stateBox}>
                <Text style={styles.emptyTitle}>Unable to Load Hiring Pipeline</Text>
                <Text style={styles.stateText}>{loadError}</Text>
                <TouchableOpacity
                  onPress={() => loadData(false)}
                  style={styles.retryBtn}
                >
                  <Text style={styles.retryBtnText}>Retry</Text>
                </TouchableOpacity>
              </View>
            ) : filteredCandidates.length === 0 ? (
              <View style={styles.stateBox}>
                <UsersIcon size={32} color={colors.textMuted} />
                <Text style={styles.emptyTitle}>No candidates found</Text>
                <Text style={styles.stateText}>
                  Try clearing filters or add a new candidate.
                </Text>
              </View>
            ) : (
              filteredCandidates.map(c => {
                const summary = summarizeHRDecisions(c.decisions);
                const stStyle = getDecisionStyle(summary.overall);
                return (
                  <TouchableOpacity
                    key={c._id}
                    activeOpacity={0.85}
                    onPress={() => setDetailTarget(c)}
                    testID={`hr-cand-card-${c._id}`}
                    style={styles.card}
                  >
                    <View style={styles.cardHeader}>
                      <View style={styles.cardMain}>
                        <Text style={styles.cardTitle}>{c.name}</Text>
                        <Text style={styles.cardSub}>
                          {c.role} • {c.source}
                        </Text>
                        <Text style={styles.cardMeta}>{c.email}</Text>
                      </View>
                      <View
                        style={[styles.badge, { backgroundColor: stStyle.bg }]}
                      >
                        <Text style={[styles.badgeText, { color: stStyle.text }]}>
                          {c.status}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.decisionStrip}>
                      <Text style={styles.decisionSummaryText}>
                        Panel Outcome: {summary.overall} ({summary.counts.Selected} Sel •{' '}
                        {summary.counts['On Hold']} Hold • {summary.counts.Rejected} Rej •{' '}
                        {summary.counts.Pending} Pend)
                      </Text>
                    </View>

                    <View style={styles.actionsRow}>
                      <TouchableOpacity
                        onPress={() => openEditModal(c)}
                        testID={`hr-cand-edit-${c._id}`}
                        style={styles.secondaryBtn}
                      >
                        <EditIcon size={13} color={colors.primary} />
                        <Text style={styles.secondaryBtnText}>Edit</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => {
                          setAssignTarget(c);
                          setAssignIds(c.assignedInterviewerIds);
                        }}
                        style={styles.secondaryBtn}
                      >
                        <UsersIcon size={13} color={colors.primary} />
                        <Text style={styles.secondaryBtnText}>Panel ({c.assignedInterviewerIds.length})</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => openEmailModal(c)}
                        style={styles.primaryBtn}
                      >
                        <MailIcon size={13} color="#FFFFFF" />
                        <Text style={styles.primaryBtnText}>Email</Text>
                      </TouchableOpacity>
                    </View>
                  </TouchableOpacity>
                );
              })
            )}
          </>
        ) : (
          vacancies.map(vac => (
            <View key={vac._id} style={styles.card}>
              <View style={styles.cardHeader}>
                <View style={styles.cardMain}>
                  <Text style={styles.cardTitle}>{vac.title}</Text>
                  <Text style={styles.cardSub}>
                    {vac.department} • {vac.openings} Opening(s)
                  </Text>
                </View>
                <View
                  style={[
                    styles.badge,
                    vac.priority === 'High'
                      ? styles.badgeRed
                      : vac.priority === 'Medium'
                      ? styles.badgeAmber
                      : styles.badgeGreen,
                  ]}
                >
                  <Text
                    style={[
                      styles.badgeText,
                      vac.priority === 'High'
                        ? styles.textRed
                        : vac.priority === 'Medium'
                        ? styles.textAmber
                        : styles.textGreen,
                    ]}
                  >
                    {vac.priority}
                  </Text>
                </View>
              </View>
              <TouchableOpacity
                onPress={() => openAddModal(vac.title)}
                style={styles.primaryBtn}
              >
                <PlusIcon size={14} color="#FFFFFF" />
                <Text style={styles.primaryBtnText}>Add Candidate for Role</Text>
              </TouchableOpacity>
            </View>
          ))
        )}
      </ScrollView>

      {/* Add / Edit Modal */}
      <Modal
        visible={formOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setFormOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {editing ? 'Edit Candidate' : 'Add Candidate'}
              </Text>
              <TouchableOpacity onPress={() => setFormOpen(false)}>
                <CloseIcon size={20} color={colors.textPrimary} />
              </TouchableOpacity>
            </View>
            <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" style={styles.modalBody}>
              {formError ? (
                <View style={styles.errorBox}>
                  <Text style={styles.errorText}>{formError}</Text>
                </View>
              ) : null}

              <TouchableOpacity
                onPress={handleParseResume}
                disabled={parsingResume}
                testID="hr-hiring-parse-resume"
                style={styles.parseBtn}
              >
                {parsingResume ? (
                  <ActivityIndicator size="small" color={colors.primary} />
                ) : (
                  <>
                    <UploadIcon size={15} color={colors.primary} />
                    <Text style={styles.parseBtnText}>
                      {resumeName
                        ? `Parsed: ${resumeName}`
                        : 'Upload & Auto-Parse Resume'}
                    </Text>
                  </>
                )}
              </TouchableOpacity>

              <Text style={styles.label}>Full Name *</Text>
              <TextInput
                value={name}
                onChangeText={setName}
                placeholder="Candidate full name"
                placeholderTextColor={colors.textMuted}
                testID="hr-hiring-form-name"
                style={styles.input}
              />

              <Text style={styles.label}>Email *</Text>
              <TextInput
                value={email}
                onChangeText={setEmail}
                placeholder="candidate@example.com"
                placeholderTextColor={colors.textMuted}
                autoCapitalize="none"
                testID="hr-hiring-form-email"
                style={styles.input}
              />

              <Text style={styles.label}>Phone</Text>
              <TextInput
                value={phone}
                onChangeText={setPhone}
                placeholder="+91 98XXXXXXXX"
                placeholderTextColor={colors.textMuted}
                style={styles.input}
              />

              <Text style={styles.label}>Position / Role</Text>
              <ScrollView
keyboardShouldPersistTaps="handled"
keyboardDismissMode="on-drag"
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.filterRow}
              >
                {DEFAULT_HIRING_POSITIONS.map(pos => (
                  <TouchableOpacity
                    key={pos}
                    onPress={() => setRole(pos)}
                    style={[styles.chip, role === pos && styles.chipActive]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        role === pos && styles.chipTextActive,
                      ]}
                    >
                      {pos}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              <Text style={styles.label}>Source</Text>
              <View style={styles.wrap}>
                {SOURCES.map(src => (
                  <TouchableOpacity
                    key={src}
                    onPress={() => setSource(src)}
                    style={[styles.chip, source === src && styles.chipActive]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        source === src && styles.chipTextActive,
                      ]}
                    >
                      {src}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.label}>Stage / Status</Text>
              <View style={styles.wrap}>
                {HR_HIRING_STATUSES.map(st => (
                  <TouchableOpacity
                    key={st}
                    onPress={() => setStatus(st)}
                    testID={`hr-hiring-form-status-${st}`}
                    style={[styles.chip, status === st && styles.chipActive]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        status === st && styles.chipTextActive,
                      ]}
                    >
                      {st}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.label}>Interview Date (YYYY-MM-DD)</Text>
              <TextInput
                value={interviewDate}
                onChangeText={setInterviewDate}
                style={styles.input}
              />

              <Text style={styles.label}>Assign Interviewers</Text>
              <View style={styles.wrap}>
                {interviewers.map(intv => {
                  const selected = selectedInterviewerIds.includes(intv._id);
                  return (
                    <TouchableOpacity
                      key={intv._id}
                      onPress={() =>
                        toggleSelection(
                          selectedInterviewerIds,
                          intv._id,
                          setSelectedInterviewerIds,
                        )
                      }
                      style={[styles.chip, selected && styles.chipActive]}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          selected && styles.chipTextActive,
                        ]}
                      >
                        {intv.name} ({intv.position})
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={styles.label}>Notes</Text>
              <TextInput
                value={notes}
                onChangeText={setNotes}
                multiline
                placeholder="Skills, experience summary, remarks..."
                placeholderTextColor={colors.textMuted}
                style={[styles.input, styles.textArea]}
              />

              <TouchableOpacity
                onPress={handleSaveCandidate}
                disabled={saving}
                testID="hr-hiring-form-save"
                style={styles.saveBtn}
              >
                {saving ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <CheckCircleIcon size={16} color="#FFFFFF" />
                    <Text style={styles.saveBtnText}>
                      {editing ? 'Update Candidate' : 'Add Candidate'}
                    </Text>
                  </>
                )}
              </TouchableOpacity>
              <View style={styles.modalPad} />
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Assign Interviewers Modal */}
      <Modal
        visible={Boolean(assignTarget)}
        transparent
        animationType="fade"
        onRequestClose={() => setAssignTarget(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Assign Interviewers</Text>
              <TouchableOpacity onPress={() => setAssignTarget(null)}>
                <CloseIcon size={20} color={colors.textPrimary} />
              </TouchableOpacity>
            </View>
            <View style={styles.modalBody}>
              <Text style={styles.detailSub}>{assignTarget?.name}</Text>
              {interviewers.map(intv => {
                const selected = assignIds.includes(intv._id);
                return (
                  <TouchableOpacity
                    key={intv._id}
                    onPress={() => toggleSelection(assignIds, intv._id, setAssignIds)}
                    style={[styles.selectRow, selected && styles.selectRowActive]}
                  >
                    <View>
                      <Text style={styles.selectTitle}>{intv.name}</Text>
                      <Text style={styles.selectSub}>{intv.position}</Text>
                    </View>
                    {selected && <CheckCircleIcon size={18} color={colors.primary} />}
                  </TouchableOpacity>
                );
              })}
              <TouchableOpacity onPress={handleSaveInterviewers} style={styles.saveBtn}>
                <Text style={styles.saveBtnText}>Save Panel</Text>
              </TouchableOpacity>
              <View style={styles.modalPad} />
            </View>
          </View>
        </View>
      </Modal>

      {/* Candidate Decisions Detail Modal */}
      <Modal
        visible={Boolean(detailTarget)}
        transparent
        animationType="fade"
        onRequestClose={() => setDetailTarget(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Interview Decisions</Text>
              <TouchableOpacity onPress={() => setDetailTarget(null)}>
                <CloseIcon size={20} color={colors.textPrimary} />
              </TouchableOpacity>
            </View>
            {detailTarget && (
              <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" style={styles.modalBody}>
                <Text style={styles.detailName}>{detailTarget.name}</Text>
                <Text style={styles.detailSub}>
                  {detailTarget.role} • {detailTarget.email}
                </Text>
                {detailTarget.notes ? (
                  <Text style={styles.notesText}>{detailTarget.notes}</Text>
                ) : null}
                {detailTarget.decisions.length === 0 ? (
                  <Text style={styles.stateText}>No interviewers assigned yet.</Text>
                ) : (
                  detailTarget.decisions.map(d => {
                    const st = getDecisionStyle(d.decision);
                    return (
                      <View key={d.interviewerId} style={styles.decisionCard}>
                        <View style={styles.decisionTop}>
                          <Text style={styles.selectTitle}>{d.interviewerName}</Text>
                          <View style={[styles.badge, { backgroundColor: st.bg }]}>
                            <Text style={[styles.badgeText, { color: st.text }]}>
                              {d.decision}
                            </Text>
                          </View>
                        </View>
                        <Text style={styles.selectSub}>{d.role}</Text>
                        {d.remarks ? (
                          <Text style={styles.decisionRemark}>{d.remarks}</Text>
                        ) : null}
                      </View>
                    );
                  })
                )}
                <View style={styles.modalPad} />
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>

      {/* Email Modal */}
      <Modal
        visible={Boolean(emailTarget)}
        transparent
        animationType="fade"
        onRequestClose={() => setEmailTarget(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Send Candidate Email</Text>
              <TouchableOpacity onPress={() => setEmailTarget(null)}>
                <CloseIcon size={20} color={colors.textPrimary} />
              </TouchableOpacity>
            </View>
            <View style={styles.modalBody}>
              <Text style={styles.detailSub}>To: {emailTarget?.email}</Text>
              <Text style={styles.label}>Subject *</Text>
              <TextInput
                value={emailSubject}
                onChangeText={setEmailSubject}
                style={styles.input}
              />
              <Text style={styles.label}>Message</Text>
              <TextInput
                value={emailBody}
                onChangeText={setEmailBody}
                multiline
                style={[styles.input, styles.emailArea]}
              />
              <TouchableOpacity
                onPress={handleSendEmail}
                disabled={sendingEmail}
                style={styles.saveBtn}
              >
                {sendingEmail ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.saveBtnText}>Send Email</Text>
                )}
              </TouchableOpacity>
              <View style={styles.modalPad} />
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const getStyles = createThemedStyles(() => ({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: 14, paddingBottom: 28, gap: 10 },
  kpiRow: { flexDirection: 'row', gap: 6 },
  kpiCard: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 10,
    alignItems: 'center',
  },
  kpiGreen: { backgroundColor: '#ECFDF5', borderColor: '#A7F3D0' },
  kpiVal: { fontSize: 17, fontWeight: '900', color: colors.textPrimary },
  kpiLabel: { fontSize: 10.5, fontWeight: '700', color: colors.textSecondary },
  textGreen: { color: '#15803D' },
  textAmber: { color: '#B45309' },
  textRed: { color: colors.dangerText },
  topActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  segmented: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 3,
    gap: 3,
  },
  segBtn: { flex: 1, paddingVertical: 8, borderRadius: 8, alignItems: 'center' },
  segBtnActive: { backgroundColor: colors.primary },
  segText: { fontSize: 12, fontWeight: '800', color: colors.textSecondary },
  segTextActive: { color: '#FFFFFF' },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.primary,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 11,
  },
  addBtnText: { fontSize: 12.5, fontWeight: '800', color: '#FFFFFF' },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 44,
  },
  searchInput: { flex: 1, fontSize: 13.5, color: colors.textPrimary },
  clearFilterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
  },
  filterCountText: { fontSize: 11.5, fontWeight: '700', color: colors.textSecondary },
  clearFilterLink: { fontSize: 12, fontWeight: '800', color: colors.primary },
  filterRow: { gap: 6, paddingVertical: 2 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 99,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipSecondary: {
    backgroundColor: colors.tealBadgeBg,
    borderColor: colors.tealBadgeBorder,
  },
  chipText: { fontSize: 11.5, fontWeight: '700', color: colors.textSecondary },
  chipTextActive: { color: '#FFFFFF' },
  chipSecondaryText: { color: colors.primary },
  stateBox: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 28,
    alignItems: 'center',
    gap: 8,
  },
  emptyTitle: { fontSize: 15, fontWeight: '800', color: colors.textPrimary },
  stateText: { fontSize: 13, color: colors.textSecondary, textAlign: 'center' },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 13,
    gap: 9,
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  cardMain: { flex: 1 },
  cardTitle: { fontSize: 14.5, fontWeight: '800', color: colors.textPrimary },
  cardSub: { fontSize: 12, color: colors.textSecondary, marginTop: 1 },
  cardMeta: { fontSize: 11.5, color: colors.textMuted, marginTop: 1 },
  badge: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 99,
    alignSelf: 'flex-start',
  },
  badgeGreen: { backgroundColor: '#ECFDF5' },
  badgeAmber: { backgroundColor: '#FFFBEB' },
  badgeRed: { backgroundColor: colors.dangerBg },
  badgeText: { fontSize: 10.5, fontWeight: '800' },
  decisionStrip: {
    backgroundColor: colors.background,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  decisionSummaryText: { fontSize: 11.5, fontWeight: '700', color: colors.textSecondary },
  actionsRow: { flexDirection: 'row', gap: 7 },
  secondaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: colors.tealBadgeBg,
    borderWidth: 1,
    borderColor: colors.tealBadgeBorder,
    borderRadius: 10,
    paddingVertical: 8,
  },
  secondaryBtnText: { fontSize: 12, fontWeight: '800', color: colors.primary },
  primaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: colors.primary,
    borderRadius: 10,
    paddingVertical: 8,
  },
  primaryBtnText: { fontSize: 12, fontWeight: '800', color: '#FFFFFF' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: colors.backdrop,
    justifyContent: 'center',
    padding: 16,
  },
  modalCard: {
    backgroundColor: colors.surface,
    borderRadius: 20,
    maxHeight: '88%',
    overflow: 'hidden',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  modalTitle: { fontSize: 16.5, fontWeight: '900', color: colors.textPrimary },
  modalBody: { paddingHorizontal: 18, paddingTop: 12 },
  errorBox: { backgroundColor: colors.dangerBg, borderRadius: 10, padding: 9, marginBottom: 6 },
  errorText: { fontSize: 12, fontWeight: '700', color: colors.dangerText },
  parseBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: colors.tealBadgeBg,
    borderWidth: 1,
    borderColor: colors.tealBadgeBorder,
    borderRadius: 11,
    paddingVertical: 11,
    marginBottom: 8,
  },
  parseBtnText: { fontSize: 12.5, fontWeight: '800', color: colors.primary },
  label: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.textSecondary,
    marginTop: 8,
    marginBottom: 4,
  },
  input: {
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 11,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13.5,
    color: colors.textPrimary,
  },
  textArea: { minHeight: 68, textAlignVertical: 'top' },
  emailArea: { minHeight: 110, textAlignVertical: 'top' },
  saveBtn: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.primary,
    borderRadius: 12,
    paddingVertical: 12,
  },
  saveBtnText: { fontSize: 13.5, fontWeight: '800', color: '#FFFFFF' },
  selectRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 11,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
    marginTop: 7,
  },
  selectRowActive: { borderColor: colors.primary, backgroundColor: colors.tealBadgeBg },
  selectTitle: { fontSize: 13.5, fontWeight: '800', color: colors.textPrimary },
  selectSub: { fontSize: 11.5, color: colors.textSecondary },
  detailName: { fontSize: 17, fontWeight: '900', color: colors.textPrimary },
  detailSub: { fontSize: 12.5, color: colors.textSecondary, marginBottom: 8 },
  notesText: { fontSize: 12.5, color: colors.textPrimary, marginBottom: 10, lineHeight: 18 },
  decisionCard: {
    backgroundColor: colors.background,
    borderRadius: 12,
    padding: 11,
    marginBottom: 8,
    gap: 3,
  },
  decisionTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  decisionRemark: { fontSize: 12.5, color: colors.textPrimary, marginTop: 3 },
  modalPad: { height: 22 },
  retryBtn: {
    marginTop: 8,
    backgroundColor: colors.primary,
    borderRadius: 10,
    paddingHorizontal: 18,
    paddingVertical: 8,
  },
  retryBtnText: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '700' },
}));
