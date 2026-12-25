import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { LayersIcon, ShieldCheckIcon } from '../../components/common/AppIcons';
import { getAdminTeamsApi } from '../../services/api/adminApi';
import { AdminTeamRecord } from '../../services/mockAdminService';
import { colors } from '../../theme/colors';
import { createThemedStyles } from '../../theme/themedStyles';

interface AdminTeamsScreenProps {
  onShowToast: (type: 'success' | 'error' | 'info', message: string) => void;
  getTeamsFn?: () => Promise<AdminTeamRecord[]>;
}

export const AdminTeamsScreen: React.FC<AdminTeamsScreenProps> = ({
  onShowToast,
  getTeamsFn = getAdminTeamsApi,
}) => {
  const styles = getStyles();
  const [teams, setTeams] = useState<AdminTeamRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const loadTeams = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError('');
      try {
        const list = await getTeamsFn();
        setTeams(list);
      } catch (err: any) {
        const msg = err?.message || 'Failed to load teams';
        setError(msg);
        onShowToast('error', msg);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [getTeamsFn, onShowToast],
  );

  useEffect(() => {
    loadTeams();
  }, [loadTeams]);

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => loadTeams(true)}
          tintColor={colors.primary}
        />
      }
    >
      <View style={styles.readOnlyBanner} testID="admin-teams-readonly-banner">
        <ShieldCheckIcon size={16} color={colors.primary} />
        <Text style={styles.readOnlyText}>
          Read-only view for Admin — team mutations are restricted.
        </Text>
      </View>

      {loading ? (
        <View style={styles.stateBox}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.stateText}>Loading teams...</Text>
        </View>
      ) : error && teams.length === 0 ? (
        <View style={styles.stateBox} testID="admin-teams-error">
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity
            onPress={() => loadTeams()}
            testID="admin-teams-retry"
            style={styles.retryBtn}
          >
            <Text style={styles.retryText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : teams.length === 0 ? (
        <View style={styles.stateBox}>
          <LayersIcon size={32} color={colors.textMuted} />
          <Text style={styles.stateText}>No teams found.</Text>
        </View>
      ) : (
        teams.map(team => (
          <View key={team._id} style={styles.card}>
            <View style={styles.headerRow}>
              <View style={styles.iconBox}>
                <LayersIcon size={18} color={colors.primary} />
              </View>
              <View style={styles.main}>
                <Text style={styles.cardTitle}>{team.name}</Text>
                <Text style={styles.cardSub}>
                  {team.department} • Lead: {team.leadName} ({team.leadRole})
                </Text>
              </View>
            </View>
            {Boolean(team.description) && (
              <Text style={styles.desc}>{team.description}</Text>
            )}

            <Text style={styles.subLabel}>
              Members ({team.members.length})
            </Text>
            <View style={styles.wrap}>
              {team.members.map(m => (
                <View key={m._id} style={styles.chip}>
                  <Text style={styles.chipText}>
                    {m.name} • {m.position || 'Member'}
                  </Text>
                </View>
              ))}
            </View>

            <Text style={styles.subLabel}>
              Assigned Projects ({team.projects.length})
            </Text>
            <View style={styles.wrap}>
              {team.projects.map((p, idx) => (
                <View key={`${team._id}-proj-${idx}`} style={styles.projectChip}>
                  <Text style={styles.projectChipText}>{p}</Text>
                </View>
              ))}
            </View>
          </View>
        ))
      )}
    </ScrollView>
  );
};

const getStyles = createThemedStyles(() => ({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: 14, paddingBottom: 28, gap: 10 },
  readOnlyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.tealBadgeBg,
    borderWidth: 1,
    borderColor: colors.tealBadgeBorder,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  readOnlyText: { flex: 1, fontSize: 12.5, fontWeight: '700', color: colors.primary },
  stateBox: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 28,
    alignItems: 'center',
    gap: 8,
  },
  stateText: { fontSize: 13, color: colors.textSecondary },
  errorText: { fontSize: 13, fontWeight: '700', color: colors.dangerText, textAlign: 'center' },
  retryBtn: {
    marginTop: 4,
    backgroundColor: colors.primary,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 10,
  },
  retryText: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '800' },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    gap: 8,
  },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: colors.tealBadgeBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  main: { flex: 1 },
  cardTitle: { fontSize: 15, fontWeight: '900', color: colors.textPrimary },
  cardSub: { fontSize: 12, color: colors.textSecondary },
  desc: { fontSize: 12.5, color: colors.textPrimary, lineHeight: 18 },
  subLabel: { fontSize: 11.5, fontWeight: '800', color: colors.textSecondary, marginTop: 2 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 99,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  chipText: { fontSize: 11, fontWeight: '700', color: colors.textPrimary },
  projectChip: {
    backgroundColor: colors.tealBadgeBg,
    borderWidth: 1,
    borderColor: colors.tealBadgeBorder,
    borderRadius: 99,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  projectChipText: { fontSize: 11, fontWeight: '800', color: colors.primary },
}));
