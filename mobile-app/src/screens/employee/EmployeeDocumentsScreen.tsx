import React, { useCallback, useEffect, useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { ShieldCheckIcon } from '../../components/common/AppIcons';
import { EmployeeDocumentsSection } from '../../components/employee/EmployeeDocumentsSection';
import {
  getEmployeeProfileApi,
  updateEmployeeProfileApi,
  UploadableFilePart,
} from '../../services/api/employeeApi';
import {
  DOCUMENT_LABELS,
  EmployeeDocumentKey,
  EmployeeProfile,
} from '../../services/mockEmployeeService';
import { colors } from '../../theme/colors';
import { createThemedStyles } from '../../theme/themedStyles';

interface EmployeeDocumentsScreenProps {
  userName?: string;
  userEmail?: string;
  onShowToast: (type: 'success' | 'error' | 'info', message: string) => void;
}

export const EmployeeDocumentsScreen: React.FC<
  EmployeeDocumentsScreenProps
> = ({ userName: _userName, userEmail: _userEmail, onShowToast }) => {
  const styles = getStyles();
  const [profile, setProfile] = useState<EmployeeProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [stagedFiles, setStagedFiles] = useState<
    Partial<Record<EmployeeDocumentKey, UploadableFilePart | null>>
  >({});
  const [loadError, setLoadError] = useState('');

  const fetchProfile = useCallback(async () => {
    setLoadError('');
    try {
      const data = await getEmployeeProfileApi();
      setProfile(data);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Failed to fetch profile';
      setLoadError(msg);
      onShowToast('error', msg);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [onShowToast]);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  const handleStageFile = (
    key: EmployeeDocumentKey,
    file: UploadableFilePart | null,
  ) => {
    setStagedFiles(prev => ({ ...prev, [key]: file }));
  };

  const handleCommitFiles = async () => {
    const uploadedDocuments: Partial<
      Record<EmployeeDocumentKey, UploadableFilePart>
    > = {};
    (Object.keys(stagedFiles) as EmployeeDocumentKey[]).forEach(key => {
      const f = stagedFiles[key];
      if (f) uploadedDocuments[key] = f;
    });

    if (Object.keys(uploadedDocuments).length === 0) return;

    setUploading(true);
    try {
      const updated = await updateEmployeeProfileApi({ uploadedDocuments });
      setProfile(updated);
      setStagedFiles({});
      onShowToast('success', 'Identity updated successfully');
    } catch (err) {
      onShowToast(
        'error',
        err instanceof Error ? err.message : 'Update failed',
      );
    } finally {
      setUploading(false);
    }
  };

  const docKeys = Object.keys(DOCUMENT_LABELS) as EmployeeDocumentKey[];
  const docs = profile?.documents || {};
  const verifiedCount = docKeys.filter(k => Boolean(docs[k]?.verified)).length;
  const rejectedCount = docKeys.filter(
    k => !docs[k]?.verified && Boolean(docs[k]?.rejectionReason),
  ).length;
  const pendingCount = docKeys.filter(
    k => !docs[k]?.verified && !docs[k]?.rejectionReason && Boolean(docs[k]?.path),
  ).length;
  const missingCount =
    docKeys.length - verifiedCount - rejectedCount - pendingCount;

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
            fetchProfile();
          }}
          colors={[colors.primary]}
        />
      }
    >
      <View style={styles.statusRow}>
        {profile?.profileVerified && (
          <ShieldCheckIcon size={14} color="#16A34A" />
        )}
        <Text style={styles.statusText}>
          {profile?.profileVerified
            ? 'Verified Personnel'
            : 'Awaiting Audit'}
        </Text>
      </View>

      {/* Summary Chips */}
      <View style={styles.statsRow}>
        <View style={styles.statCard}>
          <Text style={[styles.statVal, styles.verifiedVal]}>
            {verifiedCount}
          </Text>
          <Text style={styles.statLabel}>Verified</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={[styles.statVal, styles.pendingVal]}>
            {pendingCount}
          </Text>
          <Text style={styles.statLabel}>Pending</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={[styles.statVal, styles.rejectedVal]}>
            {rejectedCount}
          </Text>
          <Text style={styles.statLabel}>Rejected</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statVal}>{missingCount}</Text>
          <Text style={styles.statLabel}>Missing</Text>
        </View>
      </View>

      {loading ? (
        <View style={styles.loadingCard}>
          <Text style={styles.loadingText}>Loading document registry...</Text>
        </View>
      ) : loadError ? (
        <View style={styles.loadingCard}>
          <Text style={styles.loadingText}>{loadError}</Text>
          <Text
            onPress={() => {
              setLoading(true);
              fetchProfile();
            }}
            style={[styles.loadingText, styles.retryText]}
          >
            Tap to Retry
          </Text>
        </View>
      ) : (
        <EmployeeDocumentsSection
          profile={profile}
          stagedFiles={stagedFiles}
          uploading={uploading}
          onStageFile={handleStageFile}
          onCommitFiles={handleCommitFiles}
          onShowToast={onShowToast}
        />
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
  headerTextCol: {
    flex: 1,
    gap: 2,
  },
  pageTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: colors.textPrimary,
    letterSpacing: -0.4,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  statCard: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 10,
    alignItems: 'center',
    gap: 2,
  },
  statVal: {
    fontSize: 18,
    fontWeight: '900',
    color: colors.textPrimary,
  },
  verifiedVal: { color: '#16A34A' },
  pendingVal: { color: '#D97706' },
  rejectedVal: { color: '#DC2626' },
  statLabel: {
    fontSize: 10.5,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  loadingCard: {
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 30,
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  retryText: {
    color: colors.primary,
    marginTop: 8,
  },
}));
