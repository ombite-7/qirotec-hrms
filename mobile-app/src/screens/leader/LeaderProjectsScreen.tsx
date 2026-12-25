import React, { useCallback, useEffect, useState } from 'react';
import {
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
  PencilIcon,
  PlusIcon,
} from '../../components/common/AppIcons';
import { DatePickerModal } from '../../components/common/DatePickerModal';
import { SelectModal, SelectOption } from '../../components/common/SelectModal';
import {
  createLeaderProjectApi,
  deleteLeaderProjectApi,
  getLeaderProjectsApi,
  getLeaderTeamsApi,
  updateLeaderProjectApi,
  updateLeaderProjectStatusApi,
} from '../../services/api/leaderApi';
import {
  ALL_PROJECT_FORM_STATUSES,
  LEADER_PROJECT_STATUSES,
  LeaderProjectItem,
  LeaderProjectStatus,
  LeaderTeamItem,
} from '../../services/mockLeaderService';
import { colors } from '../../theme/colors';
import { convertDMYToYMD, formatDMY } from '../../utils/dateUtils';
import { createThemedStyles } from '../../theme/themedStyles';

interface LeaderProjectsScreenProps {
  userRole?: string;
  initialStatus?: string;
  onClearFilter?: () => void;
  onShowToast: (type: 'success' | 'error' | 'info', message: string) => void;
}

const FILTER_OPTIONS: SelectOption<string>[] = [
  { label: 'All project statuses', value: 'All' },
  { label: 'Planning', value: 'Planning' },
  { label: 'To Do', value: 'To Do' },
  { label: 'In Progress', value: 'In Progress' },
  { label: 'On Hold', value: 'On Hold' },
  { label: 'Completed', value: 'Completed' },
  { label: 'Ongoing', value: 'Ongoing' },
  { label: 'Cancelled', value: 'Cancelled' },
];

const FORM_STATUS_OPTIONS: SelectOption<LeaderProjectStatus>[] =
  ALL_PROJECT_FORM_STATUSES.map(s => ({ label: s, value: s }));

const getLeaderDisplayStatus = (status: LeaderProjectStatus) =>
  status === 'Planning' ? 'To Do' : status;

const getStatusColors = (status: string) => {
  switch (status) {
    case 'Completed':
      return { bg: '#ECFDF5', border: '#A7F3D0', text: '#15803D' };
    case 'In Progress':
      return { bg: '#FFFBEB', border: '#FDE68A', text: '#B45309' };
    case 'To Do':
    case 'Planning':
      return { bg: '#ECFEFF', border: '#A5F3FC', text: '#0E7490' };
    case 'On Hold':
      return { bg: '#FEF2F2', border: '#FECACA', text: '#DC2626' };
    default:
      return { bg: '#F1F5F9', border: '#CBD5E1', text: '#475569' };
  }
};

export const LeaderProjectsScreen: React.FC<LeaderProjectsScreenProps> = ({
  userRole: _userRole = 'team_lead',
  initialStatus = 'All',
  onClearFilter,
  onShowToast,
}) => {
  const styles = getStyles();
  const [projects, setProjects] = useState<LeaderProjectItem[]>([]);
  const [teams, setTeams] = useState<LeaderTeamItem[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>(initialStatus || 'All');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState('');

  // Create/Edit modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [startDateDMY, setStartDateDMY] = useState('');
  const [endDateDMY, setEndDateDMY] = useState('');
  const [formStatus, setFormStatus] = useState<LeaderProjectStatus>('Planning');
  const [completion, setCompletion] = useState(0);
  const [assignedTeams, setAssignedTeams] = useState<string[]>([]);
  const [formError, setFormError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  // Quick status modal, Detail modal, and Delete confirmation
  const [statusTarget, setStatusTarget] = useState<LeaderProjectItem | null>(null);
  const [detailProject, setDetailProject] = useState<LeaderProjectItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<LeaderProjectItem | null>(null);

  useEffect(() => {
    setStatusFilter(initialStatus || 'All');
  }, [initialStatus]);

  const fetchData = useCallback(async () => {
    setLoadError('');
    try {
      const [projRes, teamsRes] = await Promise.all([
        getLeaderProjectsApi(),
        getLeaderTeamsApi(),
      ]);
      setProjects(projRes);
      setTeams(teamsRes);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Failed to load projects';
      setLoadError(msg);
      onShowToast('error', msg);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [onShowToast]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const visibleProjects = projects.filter(p => {
    if (!statusFilter || statusFilter === 'All') return true;
    if (statusFilter === 'Ongoing') {
      return !['Completed', 'Cancelled'].includes(p.status);
    }
    return p.status === statusFilter;
  });

  const openCreateModal = () => {
    setEditingId(null);
    setName('');
    setDescription('');
    setStartDateDMY('');
    setEndDateDMY('');
    setFormStatus('Planning');
    setCompletion(0);
    setAssignedTeams([]);
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (project: LeaderProjectItem) => {
    setEditingId(project._id);
    setName(project.name);
    setDescription(project.description || '');
    setStartDateDMY(project.startDate ? formatDMY(project.startDate) : '');
    setEndDateDMY(project.endDate ? formatDMY(project.endDate) : '');
    setFormStatus(project.status);
    setCompletion(project.completion || 0);
    setAssignedTeams(project.assignedTeams.map(t => t._id));
    setFormError('');
    setModalOpen(true);
  };

  const toggleTeam = (teamId: string) => {
    setAssignedTeams(prev =>
      prev.includes(teamId)
        ? prev.filter(id => id !== teamId)
        : [...prev, teamId],
    );
  };

  const handleSave = async () => {
    if (isSaving) return;
    if (!name.trim()) {
      setFormError('Project name is required');
      return;
    }
    setIsSaving(true);
    setFormError('');
    try {
      const payload = {
        name,
        description,
        startDate: convertDMYToYMD(startDateDMY) || undefined,
        endDate: convertDMYToYMD(endDateDMY) || undefined,
        status: formStatus,
        completion,
        assignedTeams,
      };
      if (editingId) {
        await updateLeaderProjectApi(editingId, payload);
        onShowToast('success', 'Project updated successfully');
      } else {
        await createLeaderProjectApi(payload);
        onShowToast('success', 'Project created successfully');
      }
      setModalOpen(false);
      await fetchData();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Failed to save project',
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleQuickStatusUpdate = async (
    nextStatus: (typeof LEADER_PROJECT_STATUSES)[number],
  ) => {
    if (!statusTarget) return;
    try {
      await updateLeaderProjectStatusApi(statusTarget._id, nextStatus);
      setStatusTarget(null);
      onShowToast('success', 'Project status updated successfully');
      await fetchData();
    } catch (err) {
      onShowToast(
        'error',
        err instanceof Error ? err.message : 'Failed to update project status',
      );
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteLeaderProjectApi(deleteTarget._id);
      setDeleteTarget(null);
      onShowToast('success', 'Project deleted successfully');
      await fetchData();
    } catch (err) {
      onShowToast(
        'error',
        err instanceof Error ? err.message : 'Failed to delete project',
      );
    }
  };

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
            fetchData();
          }}
          colors={[colors.primary]}
        />
      }
    >
      <View style={styles.headerRow}>
        <View style={styles.headerLeft}>
          <Text style={styles.pageTitle}>Projects</Text>
          <Text style={styles.subtitleText}>
            {visibleProjects.length} shown of {projects.length} project
            {projects.length === 1 ? '' : 's'}
          </Text>
        </View>
        <TouchableOpacity
          onPress={openCreateModal}
          activeOpacity={0.85}
          testID="leader-new-project-btn"
          style={styles.createBtn}
        >
          <PlusIcon size={16} color="#FFFFFF" />
          <Text style={styles.createBtnText}>New Project</Text>
        </TouchableOpacity>
      </View>

      {/* Status Filter Row */}
      <View style={styles.filterRow}>
        <View style={styles.filterPicker}>
          <SelectModal
            value={statusFilter}
            options={FILTER_OPTIONS}
            onChange={setStatusFilter}
            title="Filter Projects by Status"
          />
        </View>
        {statusFilter !== 'All' && (
          <TouchableOpacity
            onPress={() => {
              setStatusFilter('All');
              onClearFilter?.();
            }}
            testID="leader-project-clear-filter"
          >
            <Text style={styles.clearFilterText}>Clear filter</Text>
          </TouchableOpacity>
        )}
      </View>

      {loading ? (
        <View style={styles.centerBox}>
          <Text style={styles.emptyText}>Retrieving project matrix...</Text>
        </View>
      ) : loadError ? (
        <View style={styles.centerCard}>
          <Text style={styles.emptyText}>{loadError}</Text>
          <TouchableOpacity
            onPress={() => {
              setLoading(true);
              fetchData();
            }}
            style={styles.retryBtn}
          >
            <Text style={styles.retryBtnText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : visibleProjects.length === 0 ? (
        <View style={styles.centerCard}>
          <BriefcaseIcon size={28} color={colors.textMuted} />
          <Text style={styles.emptyText}>No active projects found.</Text>
        </View>
      ) : (
        visibleProjects.map(project => {
          const displayStatus = getLeaderDisplayStatus(project.status);
          const badgeTheme = getStatusColors(displayStatus);
          const progress = Math.min(
            100,
            Math.max(0, Number(project.completion) || 0),
          );

          return (
            <View
              key={project._id}
              testID={`leader-project-card-${project._id}`}
              style={styles.projectCard}
            >
              <View style={styles.cardTopRow}>
                <TouchableOpacity
                  onPress={() => setDetailProject(project)}
                  style={styles.projectMainBtn}
                >
                  <Text style={styles.projectName}>{project.name}</Text>
                  {project.description ? (
                    <Text style={styles.projectDesc} numberOfLines={2}>
                      {project.description}
                    </Text>
                  ) : null}
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => setStatusTarget(project)}
                  testID={`leader-project-status-pill-${project._id}`}
                  style={[
                    styles.statusPill,
                    {
                      backgroundColor: badgeTheme.bg,
                      borderColor: badgeTheme.border,
                    },
                  ]}
                >
                  <Text
                    style={[styles.statusPillText, { color: badgeTheme.text }]}
                  >
                    {displayStatus}
                  </Text>
                </TouchableOpacity>
              </View>

              <View style={styles.datesRow}>
                <View style={styles.dateItem}>
                  <CalendarIcon size={12} color={colors.primary} />
                  <Text style={styles.dateText}>
                    Start: {project.startDate ? formatDMY(project.startDate) : '—'}
                  </Text>
                </View>
                <View style={styles.dateItem}>
                  <CalendarIcon size={12} color={colors.secondary} />
                  <Text style={styles.dateText}>
                    End: {project.endDate ? formatDMY(project.endDate) : '—'}
                  </Text>
                </View>
              </View>

              {/* Progress Bar */}
              <View style={styles.progressRow}>
                <View style={styles.progressTrack}>
                  <View
                    style={[styles.progressFill, { width: `${progress}%` }]}
                  />
                </View>
                <Text style={styles.progressLabel}>{progress}%</Text>
              </View>

              <View style={styles.cardBottomRow}>
                <View style={styles.teamChipsWrap}>
                  {project.assignedTeams.length === 0 ? (
                    <Text style={styles.noTeamsText}>No teams assigned</Text>
                  ) : (
                    project.assignedTeams.map(t => (
                      <View key={t._id} style={styles.teamBadge}>
                        <Text style={styles.teamBadgeText}>{t.name}</Text>
                      </View>
                    ))
                  )}
                </View>

                <View style={styles.cardActions}>
                  <TouchableOpacity
                    onPress={() => openEditModal(project)}
                    testID={`leader-edit-project-${project._id}`}
                    style={styles.editIconBtn}
                  >
                    <PencilIcon size={15} color={colors.primary} />
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => setDeleteTarget(project)}
                    testID={`leader-delete-project-${project._id}`}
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

      {/* Initiate / Refine Project Modal */}
      <Modal
        visible={modalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" showsVerticalScrollIndicator={false}>
              <Text style={styles.modalTitle}>
                {editingId ? 'Refine Project Details' : 'Initiate Project'}
              </Text>

              {formError ? (
                <View style={styles.errorBox}>
                  <AlertTriangleIcon size={15} color={colors.dangerText} />
                  <Text style={styles.errorText}>{formError}</Text>
                </View>
              ) : null}

              <View style={styles.modalFormGap}>
                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>PROJECT NAME</Text>
                  <TextInput
                    value={name}
                    onChangeText={val => {
                      setName(val);
                      if (formError) setFormError('');
                    }}
                    placeholder="e.g. NextGen Mobile Banking"
                    placeholderTextColor={colors.textMuted}
                    testID="leader-project-name-input"
                    style={styles.textInput}
                  />
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>PROJECT DESCRIPTION</Text>
                  <TextInput
                    value={description}
                    onChangeText={setDescription}
                    placeholder="Brief architectural overview..."
                    placeholderTextColor={colors.textMuted}
                    multiline
                    numberOfLines={3}
                    textAlignVertical="top"
                    style={styles.textArea}
                  />
                </View>

                <View style={styles.twoColRow}>
                  <View style={styles.colField}>
                    <Text style={styles.fieldLabel}>START DATE</Text>
                    <DatePickerModal
                      value={startDateDMY}
                      onChange={setStartDateDMY}
                      placeholder="DD/MM/YYYY"
                      allowClear
                    />
                  </View>
                  <View style={styles.colField}>
                    <Text style={styles.fieldLabel}>TARGET END DATE</Text>
                    <DatePickerModal
                      value={endDateDMY}
                      onChange={setEndDateDMY}
                      placeholder="DD/MM/YYYY"
                      allowClear
                    />
                  </View>
                </View>

                <View style={styles.twoColRow}>
                  <View style={styles.colField}>
                    <Text style={styles.fieldLabel}>LIFECYCLE STATUS</Text>
                    <SelectModal
                      value={formStatus}
                      options={FORM_STATUS_OPTIONS}
                      onChange={setFormStatus}
                      title="Lifecycle Status"
                    />
                  </View>
                  <View style={styles.colField}>
                    <Text style={styles.fieldLabel}>COMPLETION ({completion}%)</Text>
                    <View style={styles.stepperRow}>
                      <TouchableOpacity
                        onPress={() => setCompletion(c => Math.max(0, c - 10))}
                        style={styles.stepperBtn}
                      >
                        <Text style={styles.stepperGlyph}>-</Text>
                      </TouchableOpacity>
                      <Text style={styles.stepperVal}>{completion}%</Text>
                      <TouchableOpacity
                        onPress={() => setCompletion(c => Math.min(100, c + 10))}
                        style={styles.stepperBtn}
                      >
                        <Text style={styles.stepperGlyph}>+</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>
                    ASSIGNED OPERATIONAL TEAMS
                  </Text>
                  <View style={styles.teamsSelectGrid}>
                    {teams.map(team => {
                      const selected = assignedTeams.includes(team._id);
                      return (
                        <TouchableOpacity
                          key={team._id}
                          onPress={() => toggleTeam(team._id)}
                          style={[
                            styles.teamSelectChip,
                            selected && styles.teamSelectChipActive,
                          ]}
                        >
                          <Text
                            style={[
                              styles.teamSelectChipText,
                              selected && styles.teamSelectChipTextActive,
                            ]}
                          >
                            {selected ? `✓ ${team.name}` : team.name}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              </View>
            </ScrollView>

            <View style={styles.modalActions}>
              <TouchableOpacity
                onPress={() => setModalOpen(false)}
                disabled={isSaving}
                style={styles.cancelBtn}
              >
                <Text style={styles.cancelBtnText}>Discard</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleSave}
                disabled={isSaving}
                testID="leader-project-save-btn"
                style={styles.saveBtn}
              >
                <Text style={styles.saveBtnText}>
                  {isSaving
                    ? 'Saving...'
                    : editingId
                      ? 'Save Changes'
                      : 'Initiate Project'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Quick Status Switcher Modal */}
      <Modal
        visible={Boolean(statusTarget)}
        transparent
        animationType="fade"
        onRequestClose={() => setStatusTarget(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Update Project Status</Text>
            <Text style={styles.modalSub}>{statusTarget?.name}</Text>
            <View style={styles.statusList}>
              {LEADER_PROJECT_STATUSES.map(status => {
                const active =
                  statusTarget &&
                  getLeaderDisplayStatus(statusTarget.status) === status;
                return (
                  <TouchableOpacity
                    key={status}
                    onPress={() => handleQuickStatusUpdate(status)}
                    testID={`leader-quick-status-${status}`}
                    style={[
                      styles.statusOptionRow,
                      active && styles.statusOptionRowActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusOptionText,
                        active && styles.statusOptionTextActive,
                      ]}
                    >
                      {status}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            <View style={styles.modalActions}>
              <TouchableOpacity
                onPress={() => setStatusTarget(null)}
                style={styles.cancelBtn}
              >
                <Text style={styles.cancelBtnText}>Close</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Project Details Modal */}
      <Modal
        visible={Boolean(detailProject)}
        transparent
        animationType="fade"
        onRequestClose={() => setDetailProject(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>{detailProject?.name}</Text>
            <Text style={styles.modalSub}>
              {detailProject?.description || 'No description provided.'}
            </Text>
            <Text style={styles.detailMeta}>
              Status: {detailProject ? getLeaderDisplayStatus(detailProject.status) : '—'}
            </Text>
            <Text style={styles.detailMeta}>
              Completion: {detailProject?.completion ?? 0}% (
              {detailProject?.completedTasks ?? 0}/{detailProject?.totalTasks ?? 0}{' '}
              tasks)
            </Text>
            <Text style={styles.detailMeta}>
              Timeline:{' '}
              {detailProject?.startDate ? formatDMY(detailProject.startDate) : '—'}{' '}
              → {detailProject?.endDate ? formatDMY(detailProject.endDate) : '—'}
            </Text>
            <View style={styles.modalActions}>
              <TouchableOpacity
                onPress={() => setDetailProject(null)}
                style={styles.saveBtn}
              >
                <Text style={styles.saveBtnText}>Close</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        visible={Boolean(deleteTarget)}
        transparent
        animationType="fade"
        onRequestClose={() => setDeleteTarget(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Delete Project</Text>
            <Text style={styles.modalSub}>
              Are you sure you want to delete &ldquo;{deleteTarget?.name}&rdquo;?
            </Text>
            <View style={styles.modalActions}>
              <TouchableOpacity
                onPress={() => setDeleteTarget(null)}
                style={styles.cancelBtn}
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={confirmDelete}
                testID="leader-confirm-delete-project-btn"
                style={styles.dangerBtn}
              >
                <Text style={styles.dangerBtnText}>Delete</Text>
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
    gap: 14,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  headerLeft: {
    flex: 1,
  },
  pageTitle: {
    fontSize: 25,
    fontWeight: '900',
    color: colors.textPrimary,
    letterSpacing: -0.4,
  },
  subtitleText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
    marginTop: 2,
  },
  createBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.primary,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 13,
  },
  createBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  filterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  filterPicker: {
    flex: 1,
  },
  clearFilterText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: colors.primary,
  },
  centerBox: {
    padding: 36,
    alignItems: 'center',
  },
  centerCard: {
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 28,
    alignItems: 'center',
    gap: 8,
  },
  emptyText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  projectCard: {
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 15,
    gap: 10,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  projectMainBtn: {
    flex: 1,
    gap: 3,
  },
  projectName: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  projectDesc: {
    fontSize: 12,
    color: colors.textSecondary,
    lineHeight: 17,
  },
  statusPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 99,
    borderWidth: 1,
  },
  statusPillText: {
    fontSize: 10.5,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  datesRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
  },
  dateItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  dateText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  progressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  progressTrack: {
    flex: 1,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.background,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
    backgroundColor: colors.primary,
  },
  progressLabel: {
    fontSize: 12,
    fontWeight: '900',
    color: colors.primary,
    width: 38,
    textAlign: 'right',
  },
  cardBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  teamChipsWrap: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  noTeamsText: {
    fontSize: 11,
    color: colors.textMuted,
    fontStyle: 'italic',
  },
  teamBadge: {
    backgroundColor: colors.background,
    borderRadius: 7,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  teamBadgeText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  cardActions: {
    flexDirection: 'row',
    gap: 7,
  },
  editIconBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: colors.tealBadgeBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteIconBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: colors.dangerBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteGlyph: {
    fontSize: 13,
    fontWeight: '900',
    color: colors.dangerText,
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
    gap: 12,
    maxHeight: '88%',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: colors.textPrimary,
    marginBottom: 4,
  },
  modalSub: {
    fontSize: 13,
    color: colors.textSecondary,
    lineHeight: 19,
  },
  modalFormGap: {
    gap: 11,
    marginTop: 6,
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
    marginTop: 6,
  },
  errorText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '700',
    color: colors.dangerText,
  },
  fieldGroup: {
    gap: 5,
  },
  fieldLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
    color: colors.textSecondary,
  },
  textInput: {
    height: 44,
    backgroundColor: colors.background,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 12,
    fontSize: 13.5,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  textArea: {
    minHeight: 72,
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
  twoColRow: {
    flexDirection: 'row',
    gap: 10,
  },
  colField: {
    flex: 1,
    gap: 4,
  },
  stepperRow: {
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.background,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 8,
  },
  stepperBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: colors.tealBadgeBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperGlyph: {
    fontSize: 16,
    fontWeight: '900',
    color: colors.primary,
  },
  stepperVal: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  teamsSelectGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  teamSelectChip: {
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
  },
  teamSelectChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  teamSelectChipText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  teamSelectChipTextActive: {
    color: '#FFFFFF',
  },
  statusList: {
    gap: 7,
  },
  statusOptionRow: {
    paddingHorizontal: 13,
    paddingVertical: 11,
    borderRadius: 11,
    backgroundColor: colors.background,
  },
  statusOptionRowActive: {
    backgroundColor: colors.primary,
  },
  statusOptionText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  statusOptionTextActive: {
    color: '#FFFFFF',
  },
  detailMeta: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 4,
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
    marginTop: 8,
    backgroundColor: colors.primary,
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  retryBtnText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '700',
  },
}));
