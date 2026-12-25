import React, { useCallback, useEffect, useState } from 'react';
import {
  Linking,
  Modal,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  AlertTriangleIcon,
  BriefcaseIcon,
  CalendarIcon,
  CheckSquareIcon,
  FileTextIcon,
  PencilIcon,
  PlusIcon,
  RefreshIcon,
  SearchIcon,
  UsersIcon,
} from '../../components/common/AppIcons';
import { DatePickerModal } from '../../components/common/DatePickerModal';
import { SelectModal, SelectOption } from '../../components/common/SelectModal';
import {
  createLeaderVacancyApi,
  deleteLeaderVacancyApi,
  getLeaderAssignedInterviewsApi,
  getLeaderVacanciesApi,
  submitLeaderInterviewDecisionApi,
  updateLeaderVacancyApi,
} from '../../services/api/leaderApi';
import {
  INTERVIEW_DECISIONS,
  InterviewDecisionValue,
  LeaderAssignedInterviewItem,
  LeaderVacancyItem,
  VACANCY_EMPLOYMENT_TYPES,
  VACANCY_PRIORITY_LEVELS,
  VacancyEmploymentType,
  VacancyPriorityLevel,
} from '../../services/mockLeaderService';
import { colors } from '../../theme/colors';
import { convertDMYToYMD, formatDMY } from '../../utils/dateUtils';
import { formatRoleLabel } from '../../utils/roleRouting';
import { createThemedStyles } from '../../theme/themedStyles';

interface LeaderHiringScreenProps {
  initialTab?: 'vacancies' | 'interviews';
  onShowToast: (type: 'success' | 'error' | 'info', message: string) => void;
}

const EMPLOYMENT_OPTIONS: SelectOption<VacancyEmploymentType>[] =
  VACANCY_EMPLOYMENT_TYPES.map(t => ({ label: t, value: t }));

const PRIORITY_OPTIONS: SelectOption<VacancyPriorityLevel>[] =
  VACANCY_PRIORITY_LEVELS.map(p => ({ label: p, value: p }));

const INTERVIEW_STATUS_OPTIONS: SelectOption<string>[] = [
  { label: 'All interview statuses', value: '' },
  { label: 'Scheduled', value: 'Scheduled' },
  { label: 'Completed', value: 'Completed' },
  { label: 'Cancelled', value: 'Cancelled' },
];

const formatInterviewerRole = (person: { role?: string; position?: string }) => {
  if (person.position) return person.position;
  if (person.role === 'hr') return 'HR';
  return formatRoleLabel(person.role) || 'Interviewer';
};

export const LeaderHiringScreen: React.FC<LeaderHiringScreenProps> = ({
  initialTab = 'vacancies',
  onShowToast,
}) => {
  const styles = getStyles();
  const [activeTab, setActiveTab] = useState<'vacancies' | 'interviews'>(
    initialTab === 'interviews' ? 'interviews' : 'vacancies',
  );
  const [vacancies, setVacancies] = useState<LeaderVacancyItem[]>([]);
  const [interviews, setInterviews] = useState<LeaderAssignedInterviewItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState('');

  // Vacancy Modal
  const [showVacancyModal, setShowVacancyModal] = useState(false);
  const [editingVacancy, setEditingVacancy] =
    useState<LeaderVacancyItem | null>(null);
  const [jobRole, setJobRole] = useState('');
  const [positionTitle, setPositionTitle] = useState('');
  const [department, setDepartment] = useState('');
  const [requiredSkills, setRequiredSkills] = useState('');
  const [experienceRequired, setExperienceRequired] = useState('');
  const [salaryRange, setSalaryRange] = useState('');
  const [employmentType, setEmploymentType] =
    useState<VacancyEmploymentType>('Full-Time');
  const [priorityLevel, setPriorityLevel] =
    useState<VacancyPriorityLevel>('Medium');
  const [employeesRequired, setEmployeesRequired] = useState('1');
  const [lastDateDMY, setLastDateDMY] = useState('');
  const [jobDescription, setJobDescription] = useState('');
  const [vacancyError, setVacancyError] = useState('');
  const [savingVacancy, setSavingVacancy] = useState(false);

  // Confirm Close / Delete Vacancy
  const [confirmModal, setConfirmModal] = useState<{
    visible: boolean;
    title: string;
    message: string;
    confirmLabel: string;
    onConfirm: (() => void) | null;
  }>({
    visible: false,
    title: '',
    message: '',
    confirmLabel: 'Confirm',
    onConfirm: null,
  });

  // Interviews filters & modals
  const [interviewSearch, setInterviewSearch] = useState('');
  const [interviewDateDMY, setInterviewDateDMY] = useState('');
  const [interviewStatusFilter, setInterviewStatusFilter] = useState('');
  const [interviewDetails, setInterviewDetails] =
    useState<LeaderAssignedInterviewItem | null>(null);
  const [decisionModal, setDecisionModal] =
    useState<LeaderAssignedInterviewItem | null>(null);
  const [decisionValue, setDecisionValue] =
    useState<InterviewDecisionValue>('Selected');
  const [decisionNotes, setDecisionNotes] = useState('');
  const [submittingDecision, setSubmittingDecision] = useState(false);

  useEffect(() => {
    setActiveTab(initialTab === 'interviews' ? 'interviews' : 'vacancies');
  }, [initialTab]);

  const loadData = useCallback(async () => {
    setLoadError('');
    try {
      const [vacList, intList] = await Promise.all([
        getLeaderVacanciesApi(),
        getLeaderAssignedInterviewsApi(),
      ]);
      setVacancies(vacList);
      setInterviews(intList);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Failed to load hiring data';
      setLoadError(msg);
      onShowToast('error', msg);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [onShowToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const resetVacancyForm = () => {
    setEditingVacancy(null);
    setJobRole('');
    setPositionTitle('');
    setDepartment('');
    setRequiredSkills('');
    setExperienceRequired('');
    setSalaryRange('');
    setEmploymentType('Full-Time');
    setPriorityLevel('Medium');
    setEmployeesRequired('1');
    setLastDateDMY('');
    setJobDescription('');
    setVacancyError('');
  };

  const openCreateVacancy = () => {
    resetVacancyForm();
    setShowVacancyModal(true);
  };

  const openEditVacancy = (vacancy: LeaderVacancyItem) => {
    setEditingVacancy(vacancy);
    setJobRole(vacancy.jobRole);
    setPositionTitle(vacancy.positionTitle);
    setDepartment(vacancy.department);
    setRequiredSkills(vacancy.requiredSkills);
    setExperienceRequired(vacancy.experienceRequired);
    setSalaryRange(vacancy.salaryRange || '');
    setEmploymentType(vacancy.employmentType);
    setPriorityLevel(vacancy.priorityLevel);
    setEmployeesRequired(String(vacancy.numberOfEmployeesRequired));
    setLastDateDMY(
      vacancy.lastDateToApply ? formatDMY(vacancy.lastDateToApply) : '',
    );
    setJobDescription(vacancy.jobDescription);
    setVacancyError('');
    setShowVacancyModal(true);
  };

  const handleSaveVacancy = async () => {
    if (savingVacancy) return;
    const lastDateYMD = convertDMYToYMD(lastDateDMY);
    if (
      !jobRole.trim() ||
      !positionTitle.trim() ||
      !department.trim() ||
      !requiredSkills.trim() ||
      !experienceRequired.trim() ||
      !jobDescription.trim() ||
      !lastDateYMD
    ) {
      setVacancyError('Please fill in all required fields including Last Date.');
      return;
    }

    setSavingVacancy(true);
    setVacancyError('');
    try {
      const payload = {
        jobRole,
        positionTitle,
        department,
        requiredSkills,
        experienceRequired,
        salaryRange,
        employmentType,
        priorityLevel,
        numberOfEmployeesRequired: Math.max(1, Number(employeesRequired) || 1),
        lastDateToApply: lastDateYMD,
        jobDescription,
      };
      if (editingVacancy) {
        await updateLeaderVacancyApi(editingVacancy._id, payload);
        onShowToast('success', 'Vacancy updated successfully');
      } else {
        await createLeaderVacancyApi(payload);
        onShowToast('success', 'Vacancy created successfully');
      }
      setShowVacancyModal(false);
      await loadData();
    } catch (err) {
      setVacancyError(
        err instanceof Error ? err.message : 'Failed to save vacancy',
      );
    } finally {
      setSavingVacancy(false);
    }
  };

  const handleStatusToggle = async (vacancy: LeaderVacancyItem) => {
    if (vacancy.status === 'Closed') return;
    const nextStatus = vacancy.status === 'Active' ? 'Inactive' : 'Active';
    try {
      await updateLeaderVacancyApi(vacancy._id, { status: nextStatus });
      await loadData();
      onShowToast('success', `Vacancy marked as ${nextStatus}`);
    } catch {
      onShowToast('error', 'Failed to update status');
    }
  };

  const promptCloseVacancy = (vacancy: LeaderVacancyItem) => {
    setConfirmModal({
      visible: true,
      title: 'Close Vacancy',
      message:
        'Are you sure you want to close this vacancy? This will mark it as closed.',
      confirmLabel: 'Close Vacancy',
      onConfirm: async () => {
        setConfirmModal(prev => ({ ...prev, visible: false }));
        try {
          await updateLeaderVacancyApi(vacancy._id, { status: 'Closed' });
          await loadData();
          onShowToast('success', 'Vacancy closed');
        } catch {
          onShowToast('error', 'Failed to close vacancy');
        }
      },
    });
  };

  const promptDeleteVacancy = (vacancy: LeaderVacancyItem) => {
    setConfirmModal({
      visible: true,
      title: 'Delete Vacancy',
      message: 'Are you sure you want to delete this vacancy?',
      confirmLabel: 'Delete',
      onConfirm: async () => {
        setConfirmModal(prev => ({ ...prev, visible: false }));
        try {
          await deleteLeaderVacancyApi(vacancy._id);
          await loadData();
          onShowToast('success', 'Vacancy deleted');
        } catch {
          onShowToast('error', 'Failed to delete vacancy');
        }
      },
    });
  };

  const handleSubmitDecision = async () => {
    if (!decisionModal || submittingDecision) return;
    setSubmittingDecision(true);
    try {
      await submitLeaderInterviewDecisionApi(decisionModal._id, {
        decision: decisionValue,
        notes: decisionNotes,
      });
      setDecisionModal(null);
      await loadData();
      onShowToast('success', 'Interview decision submitted');
    } catch (err) {
      onShowToast(
        'error',
        err instanceof Error
          ? err.message
          : 'Failed to submit interview decision',
      );
    } finally {
      setSubmittingDecision(false);
    }
  };

  const scheduledInterviewCount = interviews.filter(
    i => (i.interviewStatus || 'Scheduled') === 'Scheduled',
  ).length;
  const activeVacanciesCount = vacancies.filter(
    v => v.status === 'Active',
  ).length;
  const positionsOpenCount = vacancies.reduce(
    (sum, v) =>
      sum + Math.max(0, v.numberOfEmployeesRequired - v.hiredEmployeesCount),
    0,
  );

  const interviewDateYMD = convertDMYToYMD(interviewDateDMY);
  const filteredInterviews = interviews.filter(item => {
    const q = interviewSearch.trim().toLowerCase();
    const matchesSearch =
      !q ||
      [item.name, item.role, item.email].some(val =>
        String(val || '')
          .toLowerCase()
          .includes(q),
      );
    const matchesDate =
      !interviewDateYMD || item.interviewScheduledDate === interviewDateYMD;
    const matchesStatus =
      !interviewStatusFilter ||
      (item.interviewStatus || 'Scheduled') === interviewStatusFilter;
    return matchesSearch && matchesDate && matchesStatus;
  });

  return (
    <ScrollView
keyboardShouldPersistTaps="handled"
keyboardDismissMode="on-drag"
      style={styles.scroll}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            loadData();
          }}
          colors={[colors.primary]}
        />
      }
    >
      {/* Header matching VacancyManagementPage */}
      <View style={styles.headerRow}>
        <View style={styles.headerLeft}>
          <View style={styles.headerIconBox}>
            <BriefcaseIcon size={22} color={colors.primary} />
          </View>
          <View style={styles.headerTextCol}>
            <Text style={styles.pageTitle}>Vacancy Management</Text>
            <Text style={styles.pageSub}>
              Create & manage hiring requirements
            </Text>
          </View>
        </View>
        <TouchableOpacity
          onPress={openCreateVacancy}
          activeOpacity={0.85}
          testID="leader-publish-vacancy-btn"
          style={styles.publishBtn}
        >
          <PlusIcon size={15} color="#FFFFFF" />
          <Text style={styles.publishBtnText}>Publish Vacancy</Text>
        </TouchableOpacity>
      </View>

      {/* 3 Vacancy KPI Cards */}
      <View style={styles.kpiRow}>
        {[
          {
            label: 'Total Vacancies',
            val: vacancies.length,
            icon: <BriefcaseIcon size={16} color={colors.primary} />,
          },
          {
            label: 'Active Vacancies',
            val: activeVacanciesCount,
            icon: <CheckSquareIcon size={16} color={colors.primary} />,
          },
          {
            label: 'Positions Open',
            val: positionsOpenCount,
            icon: <UsersIcon size={16} color={colors.primary} />,
          },
        ].map(stat => (
          <View key={stat.label} style={styles.kpiCard}>
            <View style={styles.kpiIcon}>{stat.icon}</View>
            <Text style={styles.kpiVal}>{stat.val}</Text>
            <Text style={styles.kpiLabel} numberOfLines={2}>
              {stat.label}
            </Text>
          </View>
        ))}
      </View>

      {/* Sub-Tabs: Vacancies vs Scheduled Interviews */}
      <View style={styles.tabWrap}>
        <TouchableOpacity
          onPress={() => setActiveTab('vacancies')}
          testID="leader-hiring-tab-vacancies"
          style={[
            styles.tabPill,
            activeTab === 'vacancies' && styles.tabPillActive,
          ]}
        >
          <Text
            style={[
              styles.tabLabel,
              activeTab === 'vacancies' && styles.tabLabelActive,
            ]}
          >
            Vacancies
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => setActiveTab('interviews')}
          testID="leader-hiring-tab-interviews"
          style={[
            styles.tabPill,
            activeTab === 'interviews' && styles.tabPillActive,
          ]}
        >
          <Text
            style={[
              styles.tabLabel,
              activeTab === 'interviews' && styles.tabLabelActive,
            ]}
          >
            Scheduled Interviews
          </Text>
          <View
            style={[
              styles.tabCountBadge,
              activeTab === 'interviews' && styles.tabCountBadgeActive,
            ]}
          >
            <Text
              style={[
                styles.tabCountText,
                activeTab === 'interviews' && styles.tabCountTextActive,
              ]}
            >
              {scheduledInterviewCount}
            </Text>
          </View>
        </TouchableOpacity>
      </View>

      {activeTab === 'vacancies' ? (
        <>
          {loading ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyText}>Loading vacancies...</Text>
            </View>
          ) : loadError ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyText}>{loadError}</Text>
              <TouchableOpacity
                onPress={() => {
                  setLoading(true);
                  loadData();
                }}
                style={[styles.saveBtn, styles.retryBtn]}
              >
                <Text style={styles.saveBtnText}>Retry</Text>
              </TouchableOpacity>
            </View>
          ) : vacancies.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyText}>
                No vacancies found. Create a new hiring requirement to get
                started.
              </Text>
            </View>
          ) : (
            vacancies.map(v => {
              const badgeTheme =
                v.status === 'Active'
                  ? styles.badgeActive
                  : v.status === 'Inactive'
                    ? styles.badgeInactive
                    : styles.badgeClosed;
              const badgeTextTheme =
                v.status === 'Active'
                  ? styles.badgeActiveText
                  : v.status === 'Inactive'
                    ? styles.badgeInactiveText
                    : styles.badgeClosedText;

              return (
                <View
                  key={v._id}
                  testID={`leader-vacancy-card-${v._id}`}
                  style={[
                    styles.vacancyCard,
                    v.status === 'Closed' && styles.vacancyClosedCard,
                  ]}
                >
                  <View style={styles.vacancyTop}>
                    <View style={styles.vacancyTitleCol}>
                      <Text style={styles.vacancyTitle}>{v.positionTitle}</Text>
                      <Text style={styles.vacancyMeta}>
                        {v.department} • {v.jobRole} • {v.employmentType}
                      </Text>
                    </View>
                    <View style={[styles.statusBadge, badgeTheme]}>
                      <Text style={[styles.statusBadgeText, badgeTextTheme]}>
                        {v.status}
                      </Text>
                    </View>
                  </View>

                  <Text style={styles.vacancyDesc} numberOfLines={2}>
                    {v.jobDescription}
                  </Text>

                  <View style={styles.vacancyMetrics}>
                    <Text style={styles.metricLine}>
                      Required: {v.numberOfEmployeesRequired} | Hired:{' '}
                      {v.hiredEmployeesCount}
                    </Text>
                    <Text style={styles.metricLine}>
                      Priority: {v.priorityLevel}
                      {v.salaryRange ? ` • ${v.salaryRange}` : ''}
                    </Text>
                    <Text style={styles.metricLine}>
                      Last Date: {formatDMY(v.lastDateToApply)}
                    </Text>
                  </View>

                  <View style={styles.vacancyFooter}>
                    <View style={styles.statusLinksRow}>
                      <TouchableOpacity
                        onPress={() => handleStatusToggle(v)}
                        disabled={v.status === 'Closed'}
                        testID={`leader-toggle-vacancy-${v._id}`}
                      >
                        <Text
                          style={[
                            styles.footerLink,
                            v.status === 'Closed' && styles.footerLinkDisabled,
                          ]}
                        >
                          {v.status === 'Active' ? 'Deactivate' : 'Activate'}
                        </Text>
                      </TouchableOpacity>

                      {v.status !== 'Closed' && (
                        <TouchableOpacity
                          onPress={() => promptCloseVacancy(v)}
                          testID={`leader-close-vacancy-${v._id}`}
                        >
                          <Text style={styles.closeVacancyText}>Close</Text>
                        </TouchableOpacity>
                      )}
                    </View>

                    <View style={styles.cardActions}>
                      <TouchableOpacity
                        onPress={() => openEditVacancy(v)}
                        testID={`leader-edit-vacancy-${v._id}`}
                        style={styles.editIconBtn}
                      >
                        <PencilIcon size={14} color={colors.primary} />
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => promptDeleteVacancy(v)}
                        testID={`leader-delete-vacancy-${v._id}`}
                        style={styles.deleteIconBtn}
                      >
                        <Text style={styles.deleteGlyph}>✕</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>
              );
            })
          )}
        </>
      ) : (
        <>
          {/* Scheduled Interviews Sub-Tab */}
          <View style={styles.sectionCard}>
            <View style={styles.interviewHeaderRow}>
              <View style={styles.interviewTitleGroup}>
                <View style={styles.smallIconBox}>
                  <CalendarIcon size={16} color={colors.primary} />
                </View>
                <Text style={styles.sectionTitle}>My Assigned Interviews</Text>
              </View>
              <TouchableOpacity
                onPress={loadData}
                style={styles.refreshChip}
              >
                <RefreshIcon size={14} color={colors.primary} />
                <Text style={styles.refreshChipText}>Refresh</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.searchBox}>
              <SearchIcon size={15} color={colors.textMuted} />
              <TextInput
                value={interviewSearch}
                onChangeText={setInterviewSearch}
                placeholder="Search candidate, role, or email..."
                placeholderTextColor={colors.textMuted}
                testID="leader-interview-search-input"
                style={styles.searchInput}
              />
            </View>

            <View style={styles.filterRow}>
              <View style={styles.filterCol}>
                <Text style={styles.fieldLabel}>DATE</Text>
                <DatePickerModal
                  value={interviewDateDMY}
                  onChange={setInterviewDateDMY}
                  placeholder="DD/MM/YYYY"
                  allowClear
                />
              </View>
              <View style={styles.filterCol}>
                <Text style={styles.fieldLabel}>STATUS</Text>
                <SelectModal
                  value={interviewStatusFilter}
                  options={INTERVIEW_STATUS_OPTIONS}
                  onChange={setInterviewStatusFilter}
                  title="Filter Interviews by Status"
                />
              </View>
            </View>
          </View>

          {loading ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyText}>
                Loading assigned interviews...
              </Text>
            </View>
          ) : filteredInterviews.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyText}>
                {interviews.length === 0 &&
                !interviewSearch &&
                !interviewDateDMY &&
                !interviewStatusFilter
                  ? 'No interviews assigned to you yet.'
                  : 'No interviews match your filters.'}
              </Text>
            </View>
          ) : (
            filteredInterviews.map(interview => {
              const statusVal = interview.interviewStatus || 'Scheduled';
              const statusTheme =
                statusVal === 'Completed'
                  ? styles.badgeActive
                  : statusVal === 'Cancelled'
                    ? styles.badgeClosedRed
                    : styles.badgeScheduled;
              const statusTextTheme =
                statusVal === 'Completed'
                  ? styles.badgeActiveText
                  : statusVal === 'Cancelled'
                    ? styles.badgeClosedRedText
                    : styles.badgeScheduledText;

              return (
                <View
                  key={interview._id}
                  testID={`leader-interview-card-${interview._id}`}
                  style={styles.interviewCard}
                >
                  <View style={styles.interviewTopRow}>
                    <View style={styles.vacancyTitleCol}>
                      <Text style={styles.candidateName}>{interview.name}</Text>
                      <Text style={styles.vacancyMeta}>{interview.role}</Text>
                    </View>
                    <View style={[styles.statusBadge, statusTheme]}>
                      <Text style={[styles.statusBadgeText, statusTextTheme]}>
                        {statusVal}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.roundRow}>
                    <View style={styles.roundPill}>
                      <Text style={styles.roundPillText}>
                        {interview.interviewRound || 'Technical'}
                      </Text>
                    </View>
                    <Text style={styles.scheduleText}>
                      {formatDMY(interview.interviewScheduledDate)} at{' '}
                      {interview.interviewScheduledTime}
                    </Text>
                  </View>

                  <Text style={styles.metricLine}>
                    {interview.email} • {interview.phone}
                  </Text>
                  <Text style={styles.metricLine}>
                    Assigned By:{' '}
                    {interview.interviewScheduledBy?.name || 'Admin / HR'}
                  </Text>

                  {interview.myDecision ? (
                    <View style={styles.decisionBanner}>
                      <Text style={styles.decisionBannerText}>
                        Your decision: {interview.myDecision}
                        {interview.myNotes ? ` — ${interview.myNotes}` : ''}
                      </Text>
                    </View>
                  ) : null}

                  <View style={styles.interviewActionsRow}>
                    <TouchableOpacity
                      onPress={() => setInterviewDetails(interview)}
                      testID={`leader-interview-details-btn-${interview._id}`}
                      style={styles.detailsBtn}
                    >
                      <Text style={styles.detailsBtnText}>View Details</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => {
                        setDecisionValue(interview.myDecision || 'Selected');
                        setDecisionNotes(interview.myNotes || '');
                        setDecisionModal(interview);
                      }}
                      disabled={statusVal === 'Cancelled'}
                      testID={`leader-interview-decision-btn-${interview._id}`}
                      style={[
                        styles.decisionBtn,
                        statusVal === 'Cancelled' && styles.btnDisabled,
                      ]}
                    >
                      <Text style={styles.decisionBtnText}>
                        {interview.myDecision
                          ? 'Update Decision'
                          : 'Submit Decision'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })
          )}
        </>
      )}

      {/* Create / Edit Vacancy Modal */}
      <Modal
        visible={showVacancyModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowVacancyModal(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" showsVerticalScrollIndicator={false}>
              <Text style={styles.modalTitle}>
                {editingVacancy ? 'Edit Vacancy' : 'Create Hiring Requirement'}
              </Text>

              {vacancyError ? (
                <View style={styles.errorBox}>
                  <AlertTriangleIcon size={15} color={colors.dangerText} />
                  <Text style={styles.errorText}>{vacancyError}</Text>
                </View>
              ) : null}

              <View style={styles.formGap}>
                <View style={styles.filterCol}>
                  <Text style={styles.fieldLabel}>JOB ROLE</Text>
                  <TextInput
                    value={jobRole}
                    onChangeText={setJobRole}
                    placeholder="e.g. Developer"
                    placeholderTextColor={colors.textMuted}
                    testID="leader-vacancy-jobrole-input"
                    style={styles.textInput}
                  />
                </View>

                <View style={styles.filterCol}>
                  <Text style={styles.fieldLabel}>POSITION TITLE</Text>
                  <TextInput
                    value={positionTitle}
                    onChangeText={setPositionTitle}
                    placeholder="e.g. Senior Frontend Engineer"
                    placeholderTextColor={colors.textMuted}
                    testID="leader-vacancy-position-input"
                    style={styles.textInput}
                  />
                </View>

                <View style={styles.filterRow}>
                  <View style={styles.filterCol}>
                    <Text style={styles.fieldLabel}>DEPARTMENT</Text>
                    <TextInput
                      value={department}
                      onChangeText={setDepartment}
                      placeholder="e.g. Technical"
                      placeholderTextColor={colors.textMuted}
                      testID="leader-vacancy-dept-input"
                      style={styles.textInput}
                    />
                  </View>
                  <View style={styles.filterCol}>
                    <Text style={styles.fieldLabel}>EMPLOYEES REQUIRED</Text>
                    <TextInput
                      value={employeesRequired}
                      onChangeText={setEmployeesRequired}
                      keyboardType="number-pad"
                      placeholder="1"
                      placeholderTextColor={colors.textMuted}
                      style={styles.textInput}
                    />
                  </View>
                </View>

                <View style={styles.filterCol}>
                  <Text style={styles.fieldLabel}>REQUIRED SKILLS</Text>
                  <TextInput
                    value={requiredSkills}
                    onChangeText={setRequiredSkills}
                    placeholder="e.g. React Native, TypeScript"
                    placeholderTextColor={colors.textMuted}
                    testID="leader-vacancy-skills-input"
                    style={styles.textInput}
                  />
                </View>

                <View style={styles.filterRow}>
                  <View style={styles.filterCol}>
                    <Text style={styles.fieldLabel}>EXPERIENCE REQUIRED</Text>
                    <TextInput
                      value={experienceRequired}
                      onChangeText={setExperienceRequired}
                      placeholder="e.g. 2-4 Years"
                      placeholderTextColor={colors.textMuted}
                      testID="leader-vacancy-exp-input"
                      style={styles.textInput}
                    />
                  </View>
                  <View style={styles.filterCol}>
                    <Text style={styles.fieldLabel}>SALARY RANGE</Text>
                    <TextInput
                      value={salaryRange}
                      onChangeText={setSalaryRange}
                      placeholder="e.g. 6 LPA - 9 LPA"
                      placeholderTextColor={colors.textMuted}
                      style={styles.textInput}
                    />
                  </View>
                </View>

                <View style={styles.filterRow}>
                  <View style={styles.filterCol}>
                    <Text style={styles.fieldLabel}>EMPLOYMENT TYPE</Text>
                    <SelectModal
                      value={employmentType}
                      options={EMPLOYMENT_OPTIONS}
                      onChange={setEmploymentType}
                      title="Employment Type"
                    />
                  </View>
                  <View style={styles.filterCol}>
                    <Text style={styles.fieldLabel}>PRIORITY LEVEL</Text>
                    <SelectModal
                      value={priorityLevel}
                      options={PRIORITY_OPTIONS}
                      onChange={setPriorityLevel}
                      title="Priority Level"
                    />
                  </View>
                </View>

                <View style={styles.filterCol}>
                  <Text style={styles.fieldLabel}>LAST DATE TO APPLY</Text>
                  <DatePickerModal
                    value={lastDateDMY}
                    onChange={setLastDateDMY}
                    placeholder="DD/MM/YYYY"
                  />
                </View>

                <View style={styles.filterCol}>
                  <Text style={styles.fieldLabel}>JOB DESCRIPTION</Text>
                  <TextInput
                    value={jobDescription}
                    onChangeText={setJobDescription}
                    placeholder="Detailed job description..."
                    placeholderTextColor={colors.textMuted}
                    multiline
                    numberOfLines={3}
                    textAlignVertical="top"
                    testID="leader-vacancy-desc-input"
                    style={styles.textArea}
                  />
                </View>
              </View>
            </ScrollView>

            <View style={styles.modalActions}>
              <TouchableOpacity
                onPress={() => setShowVacancyModal(false)}
                style={styles.cancelBtn}
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleSaveVacancy}
                disabled={savingVacancy}
                testID="leader-vacancy-save-btn"
                style={styles.saveBtn}
              >
                <Text style={styles.saveBtnText}>
                  {savingVacancy
                    ? editingVacancy
                      ? 'Updating...'
                      : 'Publishing...'
                    : editingVacancy
                      ? 'Update Vacancy'
                      : 'Publish Vacancy'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Interview Details Modal */}
      <Modal
        visible={Boolean(interviewDetails)}
        transparent
        animationType="fade"
        onRequestClose={() => setInterviewDetails(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" showsVerticalScrollIndicator={false}>
              <Text style={styles.modalTitle}>Interview Details</Text>
              <View style={styles.detailsGrid}>
                <Text style={styles.detailLine}>
                  Candidate: {interviewDetails?.name}
                </Text>
                <Text style={styles.detailLine}>
                  Applied Position: {interviewDetails?.role}
                </Text>
                <Text style={styles.detailLine}>
                  Email: {interviewDetails?.email}
                </Text>
                <Text style={styles.detailLine}>
                  Contact: {interviewDetails?.phone}
                </Text>
                <Text style={styles.detailLine}>
                  Round: {interviewDetails?.interviewRound || 'Technical'}
                </Text>
                <Text style={styles.detailLine}>
                  Schedule:{' '}
                  {interviewDetails
                    ? formatDMY(interviewDetails.interviewScheduledDate)
                    : ''}{' '}
                  at {interviewDetails?.interviewScheduledTime}
                </Text>

                {interviewDetails?.resumeUrl &&
                interviewDetails.resumeUrl !== '#' ? (
                  <TouchableOpacity
                    onPress={() => Linking.openURL(interviewDetails.resumeUrl!)}
                    style={styles.resumeLinkBtn}
                  >
                    <FileTextIcon size={14} color={colors.primary} />
                    <Text style={styles.resumeLinkText}>
                      View / Download Resume
                    </Text>
                  </TouchableOpacity>
                ) : (
                  <Text style={styles.detailLine}>
                    Resume: Not available
                  </Text>
                )}

                <Text style={styles.fieldLabel}>ASSIGNED INTERVIEWERS</Text>
                <View style={styles.interviewersWrap}>
                  {(interviewDetails?.interviewers || []).length > 0 ? (
                    interviewDetails!.interviewers.map(p => (
                      <View key={p._id} style={styles.interviewerChip}>
                        <Text style={styles.interviewerChipText}>
                          {p.name} — {formatInterviewerRole(p)}
                        </Text>
                      </View>
                    ))
                  ) : (
                    <Text style={styles.detailLine}>
                      No interviewers assigned
                    </Text>
                  )}
                </View>
              </View>
            </ScrollView>
            <View style={styles.modalActions}>
              <TouchableOpacity
                onPress={() => setInterviewDetails(null)}
                style={styles.saveBtn}
              >
                <Text style={styles.saveBtnText}>Close</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Submit Interview Decision Modal */}
      <Modal
        visible={Boolean(decisionModal)}
        transparent
        animationType="fade"
        onRequestClose={() => setDecisionModal(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Submit Interview Decision</Text>
            <Text style={styles.modalSub}>
              {decisionModal?.name} — {decisionModal?.role}
            </Text>
            <Text style={styles.helperCopy}>
              Select your decision. Admin/HR will continue the existing hiring
              workflow.
            </Text>

            <View style={styles.decisionRow}>
              {INTERVIEW_DECISIONS.map(option => {
                const selected = decisionValue === option;
                return (
                  <TouchableOpacity
                    key={option}
                    onPress={() => setDecisionValue(option)}
                    testID={`leader-decision-option-${option}`}
                    style={[
                      styles.decisionOption,
                      selected &&
                        (option === 'Rejected'
                          ? styles.decisionRejected
                          : option === 'On Hold'
                            ? styles.decisionHold
                            : styles.decisionSelected),
                    ]}
                  >
                    <Text
                      style={[
                        styles.decisionOptionText,
                        selected &&
                          (option === 'Rejected'
                            ? styles.decisionRejectedText
                            : option === 'On Hold'
                              ? styles.decisionHoldText
                              : styles.decisionSelectedText),
                      ]}
                    >
                      {option}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={styles.filterCol}>
              <Text style={styles.fieldLabel}>NOTE (OPTIONAL)</Text>
              <TextInput
                value={decisionNotes}
                onChangeText={setDecisionNotes}
                placeholder="Add a note about your decision..."
                placeholderTextColor={colors.textMuted}
                multiline
                numberOfLines={3}
                maxLength={2000}
                textAlignVertical="top"
                testID="leader-decision-notes-input"
                style={styles.textArea}
              />
            </View>

            <View style={styles.modalActions}>
              <TouchableOpacity
                onPress={() => setDecisionModal(null)}
                style={styles.cancelBtn}
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleSubmitDecision}
                disabled={submittingDecision}
                testID="leader-decision-submit-btn"
                style={styles.saveBtn}
              >
                <Text style={styles.saveBtnText}>
                  {submittingDecision ? 'Submitting...' : 'Submit Decision'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Confirm Close / Delete Vacancy Modal */}
      <Modal
        visible={confirmModal.visible}
        transparent
        animationType="fade"
        onRequestClose={() =>
          setConfirmModal(prev => ({ ...prev, visible: false }))
        }
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>{confirmModal.title}</Text>
            <Text style={styles.helperCopy}>{confirmModal.message}</Text>
            <View style={styles.modalActions}>
              <TouchableOpacity
                onPress={() =>
                  setConfirmModal(prev => ({ ...prev, visible: false }))
                }
                style={styles.cancelBtn}
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => confirmModal.onConfirm?.()}
                testID="leader-vacancy-confirm-btn"
                style={styles.dangerBtn}
              >
                <Text style={styles.dangerBtnText}>
                  {confirmModal.confirmLabel}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
};

const getStyles = createThemedStyles(() => ({
  scroll: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: 14,
    paddingBottom: 26,
    gap: 13,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  headerLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  headerIconBox: {
    width: 44,
    height: 44,
    borderRadius: 13,
    backgroundColor: colors.tealBadgeBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTextCol: {
    flex: 1,
  },
  pageTitle: {
    fontSize: 21,
    fontWeight: '900',
    color: colors.textPrimary,
    letterSpacing: -0.3,
  },
  pageSub: {
    fontSize: 11.5,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  publishBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.primary,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
  },
  publishBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  kpiRow: {
    flexDirection: 'row',
    gap: 8,
  },
  kpiCard: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 11,
    gap: 4,
  },
  kpiIcon: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: colors.tealBadgeBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiVal: {
    fontSize: 20,
    fontWeight: '900',
    color: colors.textPrimary,
  },
  kpiLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  tabWrap: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 4,
    gap: 4,
  },
  tabPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 10,
  },
  tabPillActive: {
    backgroundColor: colors.primary,
  },
  tabLabel: {
    fontSize: 12.5,
    fontWeight: '800',
    color: colors.primary,
  },
  tabLabelActive: {
    color: '#FFFFFF',
  },
  tabCountBadge: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: colors.tealBadgeBg,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 5,
  },
  tabCountBadgeActive: {
    backgroundColor: 'rgba(255,255,255,0.22)',
  },
  tabCountText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: colors.primary,
  },
  tabCountTextActive: {
    color: '#FFFFFF',
  },
  emptyCard: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 24,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
    textAlign: 'center',
  },
  vacancyCard: {
    backgroundColor: colors.surface,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 15,
    gap: 9,
  },
  vacancyClosedCard: {
    opacity: 0.72,
  },
  vacancyTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  vacancyTitleCol: {
    flex: 1,
    gap: 2,
  },
  vacancyTitle: {
    fontSize: 15.5,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  vacancyMeta: {
    fontSize: 12,
    fontWeight: '500',
    color: colors.textSecondary,
  },
  statusBadge: {
    paddingHorizontal: 9,
    paddingVertical: 3.5,
    borderRadius: 99,
    borderWidth: 1,
  },
  badgeActive: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
  },
  badgeInactive: {
    backgroundColor: '#FFFBEB',
    borderColor: '#FDE68A',
  },
  badgeClosed: {
    backgroundColor: '#F1F5F9',
    borderColor: '#CBD5E1',
  },
  badgeScheduled: {
    backgroundColor: '#ECFEFF',
    borderColor: '#A5F3FC',
  },
  badgeClosedRed: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
  },
  statusBadgeText: {
    fontSize: 10.5,
    fontWeight: '800',
  },
  badgeActiveText: { color: '#15803D' },
  badgeInactiveText: { color: '#B45309' },
  badgeClosedText: { color: '#475569' },
  badgeScheduledText: { color: '#0E7490' },
  badgeClosedRedText: { color: '#DC2626' },
  vacancyDesc: {
    fontSize: 12.5,
    color: colors.textSecondary,
    lineHeight: 18,
  },
  vacancyMetrics: {
    backgroundColor: colors.background,
    borderRadius: 10,
    padding: 10,
    gap: 3,
  },
  metricLine: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  vacancyFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 9,
  },
  statusLinksRow: {
    flexDirection: 'row',
    gap: 14,
  },
  footerLink: {
    fontSize: 12.5,
    fontWeight: '800',
    color: colors.primary,
  },
  footerLinkDisabled: {
    color: colors.textMuted,
  },
  closeVacancyText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: colors.dangerText,
  },
  cardActions: {
    flexDirection: 'row',
    gap: 7,
  },
  editIconBtn: {
    width: 32,
    height: 32,
    borderRadius: 9,
    backgroundColor: colors.tealBadgeBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteIconBtn: {
    width: 32,
    height: 32,
    borderRadius: 9,
    backgroundColor: colors.dangerBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteGlyph: {
    fontSize: 12.5,
    fontWeight: '900',
    color: colors.dangerText,
  },
  sectionCard: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 13,
    gap: 10,
  },
  interviewHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  interviewTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  smallIconBox: {
    width: 32,
    height: 32,
    borderRadius: 9,
    backgroundColor: colors.tealBadgeBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionTitle: {
    fontSize: 15.5,
    fontWeight: '900',
    color: colors.textPrimary,
  },
  refreshChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 9,
    backgroundColor: colors.tealBadgeBg,
  },
  refreshChipText: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.primary,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.background,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 11,
    height: 40,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: colors.textPrimary,
    paddingVertical: 0,
  },
  filterRow: {
    flexDirection: 'row',
    gap: 10,
  },
  filterCol: {
    flex: 1,
    gap: 4,
  },
  fieldLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
    color: colors.textSecondary,
  },
  interviewCard: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    gap: 8,
  },
  interviewTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  candidateName: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  roundRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  roundPill: {
    backgroundColor: '#ECFEFF',
    borderRadius: 99,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  roundPillText: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.primary,
  },
  scheduleText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  decisionBanner: {
    backgroundColor: colors.infoBg,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: colors.infoBorder,
    padding: 9,
  },
  decisionBannerText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
  },
  interviewActionsRow: {
    flexDirection: 'row',
    gap: 9,
    marginTop: 2,
  },
  detailsBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#A5F3FC',
    backgroundColor: '#ECFEFF',
    alignItems: 'center',
  },
  detailsBtnText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: colors.primary,
  },
  decisionBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: colors.primary,
    alignItems: 'center',
  },
  decisionBtnText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  btnDisabled: {
    opacity: 0.45,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: colors.backdrop,
    justifyContent: 'center',
    padding: 16,
  },
  modalCard: {
    backgroundColor: colors.surface,
    borderRadius: 20,
    padding: 18,
    gap: 10,
    maxHeight: '88%',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: colors.textPrimary,
    marginBottom: 4,
  },
  modalSub: {
    fontSize: 12.5,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  helperCopy: {
    fontSize: 13,
    color: colors.textSecondary,
    lineHeight: 19,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: colors.dangerBg,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: colors.dangerBorder,
    padding: 10,
    marginVertical: 4,
  },
  errorText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '700',
    color: colors.dangerText,
  },
  formGap: {
    gap: 10,
    marginTop: 4,
  },
  textInput: {
    height: 43,
    backgroundColor: colors.background,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 12,
    fontSize: 13,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  textArea: {
    minHeight: 74,
    backgroundColor: colors.background,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  detailsGrid: {
    gap: 8,
    marginTop: 4,
  },
  detailLine: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  resumeLinkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
  },
  resumeLinkText: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.primary,
    textDecorationLine: 'underline',
  },
  interviewersWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  interviewerChip: {
    backgroundColor: '#ECFEFF',
    borderRadius: 99,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  interviewerChipText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: colors.primary,
  },
  decisionRow: {
    flexDirection: 'row',
    gap: 8,
  },
  decisionOption: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
  },
  decisionSelected: {
    backgroundColor: '#ECFDF5',
    borderColor: '#86EFAC',
  },
  decisionHold: {
    backgroundColor: '#FFFBEB',
    borderColor: '#FDE68A',
  },
  decisionRejected: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
  },
  decisionOptionText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: colors.textSecondary,
  },
  decisionSelectedText: { color: '#15803D' },
  decisionHoldText: { color: '#B45309' },
  decisionRejectedText: { color: '#DC2626' },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 6,
  },
  cancelBtn: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 11,
    backgroundColor: colors.background,
  },
  cancelBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  saveBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 11,
    backgroundColor: colors.primary,
  },
  saveBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  dangerBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 11,
    backgroundColor: colors.dangerText,
  },
  dangerBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  retryBtn: {
    marginTop: 10,
  },
}));
