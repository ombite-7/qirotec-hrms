import React, { useCallback, useEffect, useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  LayersIcon,
  UserCheckIcon,
  UsersIcon,
} from '../../components/common/AppIcons';
import { EmployeeTeam } from '../../services/mockEmployeeService';
import { getEmployeeTeamsApi } from '../../services/api/employeeApi';
import { colors } from '../../theme/colors';
import { createThemedStyles } from '../../theme/themedStyles';

interface EmployeeTeamsScreenProps {
  onShowToast: (type: 'success' | 'error' | 'info', message: string) => void;
}

export const EmployeeTeamsScreen: React.FC<EmployeeTeamsScreenProps> = ({
  onShowToast,
}) => {
  const styles = getStyles();
  const [teams, setTeams] = useState<EmployeeTeam[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const fetchMyTeams = useCallback(async () => {
    setError('');
    try {
      const data = await getEmployeeTeamsApi();
      setTeams(Array.isArray(data) ? data : []);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Failed to fetch teams';
      setError(msg);
      onShowToast('error', msg);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [onShowToast]);

  useEffect(() => {
    fetchMyTeams();
  }, [fetchMyTeams]);

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            fetchMyTeams();
          }}
          colors={[colors.primary]}
        />
      }
    >
      {Boolean(error) && (
        <View style={styles.errorBox} testID="emp-teams-error">
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity
            onPress={fetchMyTeams}
            testID="emp-teams-retry"
            style={styles.retryBtn}
          >
            <Text style={styles.retryBtnText}>Retry</Text>
          </TouchableOpacity>
        </View>
      )}

      {loading ? (
        <View style={styles.emptyCard}>
          <Text style={styles.loadingText}>Loading teams...</Text>
        </View>
      ) : teams.length === 0 ? (
        <View style={styles.emptyCard}>
          <View style={styles.emptyIconCircle}>
            <UsersIcon size={28} color={colors.textMuted} />
          </View>
          <Text style={styles.emptyTitle}>No Active Alignments</Text>
          <Text style={styles.emptySub}>
            TEAM ASSIGNMENTS ARE MANAGED BY CENTRAL OPERATIONS
          </Text>
        </View>
      ) : (
        <View style={styles.listGap}>
          {teams.map((team, idx) => {
            const members = Array.isArray(team.members) ? team.members : [];
            return (
              <View key={team._id || `${team.name}-${idx}`} style={styles.card}>
                {/* Team Card Header */}
                <View style={styles.cardHeader}>
                  <View style={styles.cardTitleGroup}>
                    <View style={styles.teamBadge}>
                      <LayersIcon size={17} color="#FFFFFF" />
                    </View>
                    <Text numberOfLines={1} style={styles.teamName}>
                      {team.name}
                    </Text>
                  </View>
                  <View style={styles.dotsBox}>
                    <Text style={styles.dotsGlyph}>•••</Text>
                  </View>
                </View>

                {/* Body */}
                <View style={styles.cardBody}>
                  {/* Team Architect */}
                  <View style={styles.leaderBox}>
                    <View style={styles.leaderIconBox}>
                      <UserCheckIcon size={18} color={colors.primary} />
                    </View>
                    <View style={styles.leaderTextCol}>
                      <Text style={styles.leaderCaption}>TEAM ARCHITECT</Text>
                      <Text style={styles.leaderName}>
                        {team.leader?.name || 'System Managed'}
                      </Text>
                    </View>
                  </View>

                  {/* Collaborators 2-col Grid */}
                  <View style={styles.collabSection}>
                    <Text style={styles.collabLabel}>COLLABORATORS</Text>
                    <View style={styles.collabGrid}>
                      {members.map((m, mIdx) => (
                        <View
                          key={m._id || `${m.name}-${mIdx}`}
                          style={styles.memberTile}
                        >
                          <View style={styles.memberAvatar}>
                            <Text style={styles.memberAvatarText}>
                              {(m.name || 'EM').slice(0, 2).toUpperCase()}
                            </Text>
                          </View>
                          <Text numberOfLines={1} style={styles.memberName}>
                            {m.name}
                          </Text>
                        </View>
                      ))}
                    </View>
                  </View>
                </View>

                {/* Card Footer */}
                <View style={styles.cardFooter}>
                  <Text style={styles.footerText}>
                    {members.length} ACTIVE MEMBERS
                  </Text>
                </View>
              </View>
            );
          })}
        </View>
      )}
    </ScrollView>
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
  errorBox: {
    backgroundColor: colors.dangerBg,
    borderWidth: 1,
    borderColor: colors.dangerBorder,
    borderRadius: 14,
    padding: 12,
  },
  errorText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: colors.dangerText,
  },
  listGap: {
    gap: 14,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    padding: 14,
    backgroundColor: '#F8FAFC',
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  cardTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  teamBadge: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  teamName: {
    flex: 1,
    fontSize: 15.5,
    fontWeight: '800',
    color: colors.primary,
    textTransform: 'uppercase',
  },
  dotsBox: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 9,
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  dotsGlyph: {
    fontSize: 10,
    color: colors.textMuted,
    letterSpacing: 1,
  },
  cardBody: {
    padding: 14,
    gap: 14,
  },
  leaderBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(18, 99, 126, 0.06)',
    borderWidth: 1,
    borderColor: 'rgba(18, 99, 126, 0.12)',
    borderRadius: 14,
    padding: 12,
  },
  leaderIconBox: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  leaderTextCol: {
    flex: 1,
  },
  leaderCaption: {
    fontSize: 9.5,
    fontWeight: '800',
    color: colors.textSecondary,
    letterSpacing: 0.7,
  },
  leaderName: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textPrimary,
    marginTop: 2,
  },
  collabSection: {
    gap: 8,
  },
  collabLabel: {
    fontSize: 9.5,
    fontWeight: '800',
    color: colors.textSecondary,
    letterSpacing: 0.7,
    paddingHorizontal: 2,
  },
  collabGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  memberTile: {
    width: '48.5%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    padding: 8,
  },
  memberAvatar: {
    width: 28,
    height: 28,
    borderRadius: 9,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  memberAvatarText: {
    fontSize: 9.5,
    fontWeight: '800',
    color: colors.textSecondary,
  },
  memberName: {
    flex: 1,
    fontSize: 11.5,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  cardFooter: {
    paddingHorizontal: 16,
    paddingVertical: 11,
    backgroundColor: '#F8FAFC',
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  footerText: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.textSecondary,
    letterSpacing: 0.7,
  },
  emptyCard: {
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.border,
    padding: 32,
    alignItems: 'center',
    gap: 8,
  },
  loadingText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  emptyIconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    fontSize: 16.5,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  emptySub: {
    fontSize: 10.5,
    fontWeight: '700',
    color: colors.textMuted,
    letterSpacing: 0.7,
    textAlign: 'center',
  },
  retryBtn: {
    marginTop: 8,
    alignSelf: 'flex-start',
    backgroundColor: colors.primary,
    borderRadius: 9,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  retryBtnText: { fontSize: 12, fontWeight: '800', color: '#FFFFFF' },
}));
