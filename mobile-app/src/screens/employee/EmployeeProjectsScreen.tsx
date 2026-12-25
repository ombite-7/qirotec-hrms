import React, { useCallback, useEffect, useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  BriefcaseIcon,
  CheckSquareIcon,
  ClockIcon,
  LayersIcon,
} from '../../components/common/AppIcons';
import { EmployeeProjectActivityModal } from '../../components/employee/EmployeeProjectActivityModal';
import { EmployeeProjectSummary } from '../../services/mockEmployeeService';
import { getEmployeeProjectsApi } from '../../services/api/employeeApi';
import { colors } from '../../theme/colors';
import { createThemedStyles } from '../../theme/themedStyles';

interface EmployeeProjectsScreenProps {
  onShowToast: (type: 'success' | 'error' | 'info', message: string) => void;
}

const getInitials = (name?: string) => {
  if (!name) return 'EM';
  const parts = name.trim().split(' ');
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
};

const getProjectProgress = (project: EmployeeProjectSummary) => {
  const progress = Number(project.completion);
  return Number.isFinite(progress) ? Math.min(100, Math.max(0, progress)) : 0;
};

const getProjectStatusMeta = (
  project: EmployeeProjectSummary,
  progress: number,
) => {
  const styles = getStyles();
  if (project.status === 'Completed' || progress >= 100) {
    return {
      label: 'Completed',
      badgeStyle: styles.badgeCompleted,
      textStyle: styles.badgeCompletedText,
      iconColor: '#047857',
      type: 'completed' as const,
    };
  }
  if (project.status === 'In Progress') {
    return {
      label: 'In Progress',
      badgeStyle: styles.badgeProgress,
      textStyle: styles.badgeProgressText,
      iconColor: '#0369A1',
      type: 'progress' as const,
    };
  }
  return {
    label: project.status || 'Pending',
    badgeStyle: styles.badgePending,
    textStyle: styles.badgePendingText,
    iconColor: '#B45309',
    type: 'pending' as const,
  };
};

export const EmployeeProjectsScreen: React.FC<EmployeeProjectsScreenProps> = ({
  onShowToast,
}) => {
  const styles = getStyles();
  const [projects, setProjects] = useState<EmployeeProjectSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [selectedProject, setSelectedProject] =
    useState<EmployeeProjectSummary | null>(null);

  const fetchMyProjects = useCallback(async () => {
    setError('');
    try {
      const data = await getEmployeeProjectsApi();
      setProjects(data);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load projects';
      setError(msg);
      onShowToast('error', msg);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [onShowToast]);

  useEffect(() => {
    fetchMyProjects();
  }, [fetchMyProjects]);

  return (
    <>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              fetchMyProjects();
            }}
            colors={[colors.primary]}
          />
        }
      >
        {loading ? (
          <View style={styles.emptyCard}>
            <Text style={styles.loadingText}>Loading projects...</Text>
          </View>
        ) : error && projects.length === 0 ? (
          <View style={styles.emptyCard} testID="emp-projects-error">
            <Text style={styles.loadingText}>{error}</Text>
            <TouchableOpacity
              onPress={fetchMyProjects}
              testID="emp-projects-retry"
              style={styles.retryBtn}
            >
              <Text style={styles.retryBtnText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : projects.length === 0 ? (
          <View style={styles.emptyCard}>
            <View style={styles.emptyIconCircle}>
              <BriefcaseIcon size={32} color={colors.textMuted} />
            </View>
            <Text style={styles.emptyTitle}>No Active Assignments</Text>
            <Text style={styles.emptySub}>
              CHECK BACK LATER FOR NEW TASK ALLOCATIONS
            </Text>
          </View>
        ) : (
          <View style={styles.listGap}>
            {projects.map((p, idx) => {
              const progress = getProjectProgress(p);
              const status = getProjectStatusMeta(p, progress);
              const completedTasks = Math.max(0, Number(p.completedTasks) || 0);
              const totalTasks = Math.max(0, Number(p.totalTasks) || 0);
              const members = Array.isArray(p.members) ? p.members : [];

              return (
                <View key={p._id || `${p.name}-${idx}`} style={styles.card}>
                  <View style={styles.cardTop}>
                    <View style={styles.cardTitleGroup}>
                      <View style={styles.layersBox}>
                        <LayersIcon size={19} color={colors.primary} />
                      </View>
                      <Text numberOfLines={1} style={styles.projectTitle}>
                        {p.name}
                      </Text>
                    </View>
                    <View style={[styles.statusBadge, status.badgeStyle]}>
                      {status.type === 'completed' ? (
                        <CheckSquareIcon size={12} color={status.iconColor} />
                      ) : status.type === 'progress' ? (
                        <ClockIcon size={12} color={status.iconColor} />
                      ) : (
                        <LayersIcon size={12} color={status.iconColor} />
                      )}
                      <Text style={[styles.statusText, status.textStyle]}>
                        {status.label}
                      </Text>
                    </View>
                  </View>

                  <Text numberOfLines={2} style={styles.description}>
                    {p.description || 'No project description provided.'}
                  </Text>

                  {/* Progress block */}
                  <View style={styles.progressSection}>
                    <View style={styles.progressHeader}>
                      <Text style={styles.progressLabel}>
                        Development progress
                      </Text>
                      <Text style={styles.progressPct}>{progress}%</Text>
                    </View>

                    <View
                      style={styles.track}
                      accessibilityRole="progressbar"
                      accessibilityValue={{ min: 0, max: 100, now: progress }}
                    >
                      <View style={[styles.fill, { width: `${progress}%` }]} />
                    </View>

                    <View style={styles.taskCountBar}>
                      <Text style={styles.taskCountLabel}>Tasks completed</Text>
                      <Text style={styles.taskCountVal}>
                        {completedTasks} / {totalTasks}
                      </Text>
                    </View>
                  </View>

                  {/* Footer: Team Members + Project Logs button */}
                  <View style={styles.footer}>
                    <View style={styles.membersCol}>
                      <Text style={styles.membersHeader}>TEAM MEMBERS</Text>
                      {members.length > 0 ? (
                        <View style={styles.avatarRow}>
                          {members.slice(0, 5).map((member, mIdx) => {
                            const avatarBg =
                              mIdx % 3 === 0
                                ? styles.avatarPrimary
                                : mIdx % 3 === 1
                                  ? styles.avatarSecondary
                                  : styles.avatarSlate;
                            return (
                              <View
                                key={member._id || `${mIdx}`}
                                style={[
                                  styles.memberAvatar,
                                  avatarBg,
                                  mIdx > 0 && styles.memberOverlap,
                                ]}
                              >
                                <Text style={styles.memberInitials}>
                                  {getInitials(member.name)}
                                </Text>
                              </View>
                            );
                          })}
                          {members.length > 5 && (
                            <View
                              style={[
                                styles.memberAvatar,
                                styles.overflowAvatar,
                                styles.memberOverlap,
                              ]}
                            >
                              <Text style={styles.overflowText}>
                                +{members.length - 5}
                              </Text>
                            </View>
                          )}
                        </View>
                      ) : (
                        <Text style={styles.noMembers}>No members assigned</Text>
                      )}
                    </View>

                    <TouchableOpacity
                      onPress={() => setSelectedProject(p)}
                      activeOpacity={0.8}
                      accessibilityLabel={`View project logs for ${p.name}`}
                      style={styles.logsBtn}
                    >
                      <Text style={styles.logsBtnText}>Project Logs →</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>

      <EmployeeProjectActivityModal
        isOpen={Boolean(selectedProject)}
        onClose={() => setSelectedProject(null)}
        project={selectedProject}
      />
    </>
  );
};

const getStyles = createThemedStyles(() => ({
  scroll: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: 16,
    gap: 14,
    paddingBottom: 28,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  headerIconBox: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: 'rgba(18, 99, 126, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pageTitle: {
    fontSize: 24,
    fontWeight: '900',
    color: colors.textPrimary,
    letterSpacing: -0.4,
  },
  listGap: {
    gap: 14,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    gap: 12,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  cardTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  layersBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(18, 99, 126, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  projectTitle: {
    flex: 1,
    fontSize: 16.5,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700',
  },
  badgeCompleted: {
    backgroundColor: '#ECFDF5',
    borderColor: 'rgba(5, 150, 105, 0.2)',
  },
  badgeCompletedText: { color: '#047857' },
  badgeProgress: {
    backgroundColor: '#F0F9FF',
    borderColor: 'rgba(2, 132, 199, 0.2)',
  },
  badgeProgressText: { color: '#0369A1' },
  badgePending: {
    backgroundColor: '#FFFBEB',
    borderColor: 'rgba(217, 119, 6, 0.2)',
  },
  badgePendingText: { color: '#B45309' },
  description: {
    fontSize: 13.5,
    color: colors.textSecondary,
    lineHeight: 19,
  },
  progressSection: {
    gap: 8,
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  progressLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  progressPct: {
    fontSize: 13.5,
    fontWeight: '800',
    color: colors.primary,
  },
  track: {
    height: 9,
    borderRadius: 999,
    backgroundColor: '#F1F5F9',
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: colors.primary,
  },
  taskCountBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  taskCountLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  taskCountVal: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: 12,
  },
  membersCol: {
    flex: 1,
  },
  membersHeader: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.textMuted,
    letterSpacing: 0.6,
    marginBottom: 6,
  },
  avatarRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  memberAvatar: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  memberOverlap: {
    marginLeft: -6,
  },
  avatarPrimary: { backgroundColor: colors.primary },
  avatarSecondary: { backgroundColor: colors.secondary },
  avatarSlate: { backgroundColor: '#475569' },
  memberInitials: {
    fontSize: 10,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  overflowAvatar: {
    backgroundColor: '#F1F5F9',
  },
  overflowText: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.textSecondary,
  },
  noMembers: {
    fontSize: 12,
    color: colors.textMuted,
  },
  logsBtn: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(18, 99, 126, 0.2)',
    backgroundColor: 'rgba(18, 99, 126, 0.04)',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  logsBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
  },
  emptyCard: {
    backgroundColor: colors.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.border,
    padding: 36,
    alignItems: 'center',
    gap: 8,
  },
  loadingText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  emptyIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '900',
    color: colors.textPrimary,
  },
  emptySub: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textMuted,
    letterSpacing: 0.7,
    textAlign: 'center',
  },
  retryBtn: {
    marginTop: 10,
    backgroundColor: colors.primary,
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  retryBtnText: { fontSize: 12.5, fontWeight: '800', color: '#FFFFFF' },
}));
