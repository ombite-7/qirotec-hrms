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
  ChevronIcon,
  PencilIcon,
  PlusIcon,
  UserCheckIcon,
  UsersIcon,
} from '../../components/common/AppIcons';
import {
  createLeaderTeamApi,
  deleteLeaderTeamApi,
  getLeaderAllEmployeesApi,
  getLeaderTeamsApi,
  updateLeaderTeamApi,
} from '../../services/api/leaderApi';
import {
  LeaderEmployeeOption,
  LeaderTeamItem,
} from '../../services/mockLeaderService';
import { colors } from '../../theme/colors';
import { createThemedStyles } from '../../theme/themedStyles';

interface LeaderTeamsScreenProps {
  userRole?: string;
  onShowToast: (type: 'success' | 'error' | 'info', message: string) => void;
}

export const LeaderTeamsScreen: React.FC<LeaderTeamsScreenProps> = ({
  userRole: _userRole = 'team_lead',
  onShowToast,
}) => {
  const styles = getStyles();
  const [teams, setTeams] = useState<LeaderTeamItem[]>([]);
  const [employees, setEmployees] = useState<LeaderEmployeeOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTeam, setEditingTeam] = useState<LeaderTeamItem | null>(null);
  const [teamName, setTeamName] = useState('');
  const [selectedMembers, setSelectedMembers] = useState<string[]>([]);
  const [empPickerOpen, setEmpPickerOpen] = useState(false);
  const [formError, setFormError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<LeaderTeamItem | null>(null);
  const [memberPreview, setMemberPreview] = useState<LeaderEmployeeOption | null>(
    null,
  );

  const loadData = useCallback(async () => {
    setLoadError('');
    try {
      const [teamsRes, empRes] = await Promise.all([
        getLeaderTeamsApi(),
        getLeaderAllEmployeesApi(),
      ]);
      setTeams(teamsRes);
      setEmployees(empRes);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load teams';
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

  const openCreateModal = () => {
    setEditingTeam(null);
    setTeamName('');
    setSelectedMembers([]);
    setEmpPickerOpen(false);
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (team: LeaderTeamItem) => {
    setEditingTeam(team);
    setTeamName(team.name);
    setSelectedMembers(team.members.map(m => m._id));
    setEmpPickerOpen(false);
    setFormError('');
    setModalOpen(true);
  };

  const toggleMember = (id: string) => {
    setSelectedMembers(prev =>
      prev.includes(id) ? prev.filter(m => m !== id) : [...prev, id],
    );
  };

  const handleSave = async () => {
    if (isSaving) return;
    if (!teamName.trim()) {
      setFormError('Team designation is required');
      return;
    }
    if (selectedMembers.length === 0) {
      setFormError('Select at least one employee');
      return;
    }
    setIsSaving(true);
    setFormError('');
    try {
      if (editingTeam) {
        await updateLeaderTeamApi(editingTeam._id, {
          name: teamName,
          members: selectedMembers,
        });
        onShowToast('success', 'Team updated successfully');
      } else {
        await createLeaderTeamApi({
          name: teamName,
          members: selectedMembers,
        });
        onShowToast('success', 'Team created successfully');
      }
      setModalOpen(false);
      await loadData();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save team');
    } finally {
      setIsSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteLeaderTeamApi(deleteTarget._id);
      setDeleteTarget(null);
      onShowToast('success', 'Team deleted successfully');
      await loadData();
    } catch (err) {
      onShowToast(
        'error',
        err instanceof Error ? err.message : 'Failed to delete team',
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
            loadData();
          }}
          colors={[colors.primary]}
        />
      }
    >
      <View style={styles.headerRow}>
        <View style={styles.headerLeft}>
          <Text style={styles.pageTitle}>Team Management</Text>
          <Text style={styles.teamCountText}>
            {teams.length} active team{teams.length === 1 ? '' : 's'}
          </Text>
        </View>
        <TouchableOpacity
          onPress={openCreateModal}
          activeOpacity={0.85}
          testID="leader-create-team-btn"
          style={styles.createBtn}
        >
          <PlusIcon size={16} color="#FFFFFF" />
          <Text style={styles.createBtnText}>Create Team</Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.centerBox}>
          <Text style={styles.emptyText}>Retrieving team structures...</Text>
        </View>
      ) : loadError ? (
        <View style={styles.centerCard}>
          <Text style={styles.emptyText}>{loadError}</Text>
          <TouchableOpacity
            onPress={() => {
              setLoading(true);
              loadData();
            }}
            style={styles.retryBtn}
          >
            <Text style={styles.retryBtnText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : teams.length === 0 ? (
        <View style={styles.centerCard}>
          <UsersIcon size={28} color={colors.textMuted} />
          <Text style={styles.emptyText}>No teams defined yet.</Text>
        </View>
      ) : (
        teams.map(team => (
          <View
            key={team._id}
            testID={`leader-team-card-${team._id}`}
            style={styles.teamCard}
          >
            <View style={styles.teamCardTop}>
              <View style={styles.teamTitleRow}>
                <View style={styles.teamIconBox}>
                  <UsersIcon size={18} color={colors.primary} />
                </View>
                <View style={styles.teamNameCol}>
                  <Text style={styles.teamName}>{team.name}</Text>
                  <View style={styles.leadRow}>
                    <UserCheckIcon size={13} color={colors.primary} />
                    <Text style={styles.leadText}>
                      Lead: {team.leader?.name || '-'}
                    </Text>
                  </View>
                </View>
              </View>

              <View style={styles.cardActions}>
                <TouchableOpacity
                  onPress={() => openEditModal(team)}
                  testID={`leader-edit-team-${team._id}`}
                  accessibilityLabel={`Edit ${team.name}`}
                  style={styles.editIconBtn}
                >
                  <PencilIcon size={15} color={colors.primary} />
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => setDeleteTarget(team)}
                  testID={`leader-delete-team-${team._id}`}
                  accessibilityLabel={`Delete ${team.name}`}
                  style={styles.deleteIconBtn}
                >
                  <Text style={styles.deleteGlyph}>✕</Text>
                </TouchableOpacity>
              </View>
            </View>

            <Text style={styles.membersHeading}>
              MEMBERS ({team.members.length})
            </Text>
            {team.members.length === 0 ? (
              <Text style={styles.noMembersText}>No members assigned</Text>
            ) : (
              <View style={styles.membersWrap}>
                {team.members.map(member => (
                  <TouchableOpacity
                    key={member._id}
                    onPress={() => setMemberPreview(member)}
                    activeOpacity={0.75}
                    style={styles.memberChip}
                  >
                    <Text style={styles.memberChipName}>{member.name}</Text>
                    <Text style={styles.memberChipPos}>
                      {member.position}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </View>
        ))
      )}

      {/* Create / Refine Team Modal */}
      <Modal
        visible={modalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <View style={styles.teamIconBox}>
                <UsersIcon size={18} color={colors.primary} />
              </View>
              <View style={styles.modalTitleCol}>
                <Text style={styles.modalTitle}>
                  {editingTeam ? 'Refine Team Structure' : 'Create Team'}
                </Text>
                <Text style={styles.modalSub}>
                  Add a team name and select its employees.
                </Text>
              </View>
            </View>

            {formError ? (
              <View style={styles.errorBox}>
                <AlertTriangleIcon size={15} color={colors.dangerText} />
                <Text style={styles.errorText}>{formError}</Text>
              </View>
            ) : null}

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>TEAM DESIGNATION</Text>
              <TextInput
                value={teamName}
                onChangeText={val => {
                  setTeamName(val);
                  if (formError) setFormError('');
                }}
                placeholder="e.g. Frontend Development"
                placeholderTextColor={colors.textMuted}
                testID="leader-team-name-input"
                style={styles.textInput}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>EMPLOYEE NAME</Text>
              <TouchableOpacity
                onPress={() => setEmpPickerOpen(open => !open)}
                activeOpacity={0.82}
                testID="leader-team-emp-dropdown-btn"
                style={styles.dropdownTrigger}
              >
                <Text style={styles.dropdownText}>
                  {selectedMembers.length > 0
                    ? `${selectedMembers.length} employee${
                        selectedMembers.length === 1 ? '' : 's'
                      } selected`
                    : 'Select employees'}
                </Text>
                <ChevronIcon
                  direction="down"
                  size={15}
                  color={colors.textSecondary}
                />
              </TouchableOpacity>

              {empPickerOpen && (
                <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" style={styles.empListScroll} nestedScrollEnabled>
                  {employees.length === 0 ? (
                    <Text style={styles.emptyEmpText}>
                      No eligible employees available.
                    </Text>
                  ) : (
                    employees.map(emp => {
                      const checked = selectedMembers.includes(emp._id);
                      return (
                        <TouchableOpacity
                          key={emp._id}
                          onPress={() => toggleMember(emp._id)}
                          testID={`leader-team-emp-option-${emp._id}`}
                          style={[
                            styles.empOptionRow,
                            checked && styles.empOptionRowSelected,
                          ]}
                        >
                          <View
                            style={[
                              styles.checkbox,
                              checked && styles.checkboxChecked,
                            ]}
                          >
                            {checked && <Text style={styles.checkGlyph}>✓</Text>}
                          </View>
                          <Text style={styles.empOptionName} numberOfLines={1}>
                            {emp.name}
                          </Text>
                          <Text style={styles.empOptionPos} numberOfLines={1}>
                            {emp.position || 'Position not set'}
                          </Text>
                        </TouchableOpacity>
                      );
                    })
                  )}
                </ScrollView>
              )}
            </View>

            <View style={styles.modalActions}>
              <TouchableOpacity
                onPress={() => setModalOpen(false)}
                disabled={isSaving}
                style={styles.cancelBtn}
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleSave}
                disabled={isSaving}
                testID="leader-team-save-btn"
                style={styles.saveBtn}
              >
                <Text style={styles.saveBtnText}>
                  {isSaving
                    ? 'Saving...'
                    : editingTeam
                      ? 'Update Team'
                      : 'Create Team'}
                </Text>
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
            <Text style={styles.modalTitle}>Delete Team</Text>
            <Text style={styles.deletePrompt}>
              Are you sure you want to remove &ldquo;{deleteTarget?.name}&rdquo;?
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
                testID="leader-confirm-delete-team-btn"
                style={styles.dangerBtn}
              >
                <Text style={styles.dangerBtnText}>Delete</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Member Quick Profile Modal */}
      <Modal
        visible={Boolean(memberPreview)}
        transparent
        animationType="fade"
        onRequestClose={() => setMemberPreview(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>{memberPreview?.name}</Text>
            <Text style={styles.memberDetailLine}>
              ID: {memberPreview?.employeeId || '—'}
            </Text>
            <Text style={styles.memberDetailLine}>
              Position: {memberPreview?.position || '—'}
            </Text>
            <Text style={styles.memberDetailLine}>
              Department: {memberPreview?.department || '—'}
            </Text>
            <Text style={styles.memberDetailLine}>
              Email: {memberPreview?.email || '—'}
            </Text>
            <View style={styles.modalActions}>
              <TouchableOpacity
                onPress={() => setMemberPreview(null)}
                style={styles.saveBtn}
              >
                <Text style={styles.saveBtnText}>Close</Text>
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
    fontSize: 24,
    fontWeight: '900',
    color: colors.textPrimary,
    letterSpacing: -0.4,
  },
  teamCountText: {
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
  teamCard: {
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 15,
    gap: 10,
  },
  teamCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  teamTitleRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  teamIconBox: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: colors.tealBadgeBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  teamNameCol: {
    flex: 1,
    gap: 2,
  },
  teamName: {
    fontSize: 15.5,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  leadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  leadText: {
    fontSize: 12,
    fontWeight: '600',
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
  membersHeading: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.7,
    color: colors.textMuted,
  },
  noMembersText: {
    fontSize: 12,
    fontStyle: 'italic',
    color: colors.textMuted,
  },
  membersWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },
  memberChip: {
    backgroundColor: colors.background,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  memberChipName: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  memberChipPos: {
    fontSize: 10.5,
    fontWeight: '500',
    color: colors.textSecondary,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: colors.backdrop,
    justifyContent: 'center',
    padding: 18,
  },
  modalCard: {
    backgroundColor: colors.surface,
    borderRadius: 20,
    padding: 18,
    gap: 12,
    maxHeight: '85%',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  modalTitleCol: {
    flex: 1,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '900',
    color: colors.textPrimary,
  },
  modalSub: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 1,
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
    fontSize: 10.5,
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
  dropdownTrigger: {
    height: 44,
    backgroundColor: colors.background,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dropdownText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  empListScroll: {
    maxHeight: 200,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    padding: 6,
  },
  emptyEmpText: {
    padding: 10,
    fontSize: 12.5,
    color: colors.textSecondary,
  },
  empOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingHorizontal: 9,
    paddingVertical: 9,
    borderRadius: 9,
  },
  empOptionRowSelected: {
    backgroundColor: colors.infoBg,
  },
  checkbox: {
    width: 18,
    height: 18,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: {
    backgroundColor: colors.primary,
  },
  checkGlyph: {
    fontSize: 11,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  empOptionName: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  empOptionPos: {
    fontSize: 11.5,
    color: colors.textSecondary,
    maxWidth: '42%',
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
  deletePrompt: {
    fontSize: 13.5,
    color: colors.textSecondary,
    lineHeight: 20,
  },
  memberDetailLine: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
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
