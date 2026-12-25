import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  ScrollView,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  CheckCircleIcon,
  MailIcon,
  MapPinIcon,
  PhoneIcon,
  ShieldCheckIcon,
  UploadIcon,
  UserIcon,
} from '../../components/common/AppIcons';
import {
  getHRProfileApi,
  updateHRProfileApi,
} from '../../services/api/hrApi';
import {
  HRDocumentKey,
  HRProfileData,
  HR_DOCUMENT_LABELS,
} from '../../services/mockHRService';
import {
  pickDocumentFiles,
  PickedDocumentFile,
} from '../../services/file/androidFileService';
import { colors } from '../../theme/colors';
import { createThemedStyles } from '../../theme/themedStyles';

interface HRProfileScreenProps {
  onShowToast: (type: 'success' | 'error' | 'info', message: string) => void;
  hideOrganizationHierarchy?: boolean;
  getProfileFn?: () => Promise<HRProfileData>;
  updateProfileFn?: (
    patch: Partial<HRProfileData>,
    uploadedKeys?: HRDocumentKey[],
    pickedFiles?: Partial<Record<HRDocumentKey, PickedDocumentFile>>,
  ) => Promise<HRProfileData>;
  pickDocFn?: () => Promise<PickedDocumentFile | null>;
}

export const HRProfileScreen: React.FC<HRProfileScreenProps> = ({
  onShowToast,
  hideOrganizationHierarchy = false,
  getProfileFn = getHRProfileApi,
  updateProfileFn = updateHRProfileApi,
  pickDocFn = async () => (await pickDocumentFiles(false))[0] || null,
}) => {
  const styles = getStyles();
  const [profile, setProfile] = useState<HRProfileData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'overview' | 'documents' | 'edit'>('overview');

  const [form, setForm] = useState({
    employeeId: '',
    phone: '',
    address: '',
    bankName: '',
    bankIFSC: '',
    bankAccountNumber: '',
    panNumber: '',
    pfNumber: '',
    uanNumber: '',
    isMarried: false,
    marriageAnniversary: '',
  });
  const [queuedUploads, setQueuedUploads] = useState<HRDocumentKey[]>([]);
  const [pickedFiles, setPickedFiles] = useState<
    Partial<Record<HRDocumentKey, PickedDocumentFile>>
  >({});
  const [saving, setSaving] = useState(false);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getProfileFn();
      setProfile(data);
      setForm({
        employeeId: data.employeeId,
        phone: data.phone,
        address: data.address,
        bankName: data.bankName,
        bankIFSC: data.bankIFSC,
        bankAccountNumber: data.bankAccountNumber,
        panNumber: data.panNumber,
        pfNumber: data.pfNumber,
        uanNumber: data.uanNumber,
        isMarried: data.isMarried,
        marriageAnniversary: data.marriageAnniversary,
      });
    } catch (err: any) {
      const message = err?.message || 'Failed to load profile';
      setError(message);
      onShowToast('error', message);
    } finally {
      setLoading(false);
    }
  }, [getProfileFn, onShowToast]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const handleQueueUpload = async (key: HRDocumentKey) => {
    if (pickDocFn) {
      try {
        const file = await pickDocFn();
        if (!file) return;
        setPickedFiles(prev => ({ ...prev, [key]: file }));
        if (!queuedUploads.includes(key)) {
          setQueuedUploads(prev => [...prev, key]);
        }
        onShowToast('info', `${HR_DOCUMENT_LABELS[key]} selected: ${file.name}`);
      } catch (err: any) {
        onShowToast('error', err?.message || 'Failed to select document');
      }
      return;
    }
    if (!queuedUploads.includes(key)) {
      setQueuedUploads(prev => [...prev, key]);
      onShowToast('info', `${HR_DOCUMENT_LABELS[key]} selected`);
    }
  };

  const handleSaveProfile = async () => {
    if (!form.phone.trim()) {
      onShowToast('error', 'Phone number is required');
      return;
    }
    setSaving(true);
    try {
      const updated = await updateProfileFn(form, queuedUploads, pickedFiles);
      setProfile(updated);
      setQueuedUploads([]);
      setPickedFiles({});
      onShowToast('success', 'Identity updated successfully');
      setActiveTab('overview');
    } catch (err: any) {
      onShowToast('error', err?.message || 'Update failed');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.loaderWrap}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.loaderText}>Loading profile...</Text>
      </View>
    );
  }

  if (error || !profile) {
    return (
      <View style={styles.loaderWrap} testID="hr-profile-error">
        <Text style={styles.errorText}>{error || 'Failed to load profile'}</Text>
        <TouchableOpacity
          onPress={loadProfile}
          testID="hr-profile-retry"
          style={styles.retryBtn}
        >
          <Text style={styles.retryBtnText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={styles.content}>
        {/* Hero Card */}
        <View style={styles.heroCard}>
          <View style={styles.heroStrip} />
          <View style={styles.heroBody}>
            <View style={styles.avatar}>
              {profile.documents?.passportPhoto?.path ? (
                <Image
                  source={{ uri: profile.documents.passportPhoto.path }}
                  style={styles.avatarImage}
                  resizeMode="cover"
                />
              ) : (
                <UserIcon size={30} color={colors.primary} />
              )}
              {profile.profileVerified && (
                <View style={styles.verifiedDot}>
                  <ShieldCheckIcon size={12} color="#FFFFFF" />
                </View>
              )}
            </View>
            <View style={styles.heroInfo}>
              <Text style={styles.heroName}>{profile.name}</Text>
              <View style={styles.badgesRow}>
                <View style={styles.deptBadge}>
                  <Text style={styles.deptBadgeText}>Department: {profile.department}</Text>
                </View>
                <View
                  style={[
                    styles.statusBadge,
                    profile.profileVerified ? styles.badgeGreen : styles.badgeAmber,
                  ]}
                >
                  <Text
                    style={[
                      styles.statusBadgeText,
                      profile.profileVerified ? styles.textGreen : styles.textAmber,
                    ]}
                  >
                    {profile.profileVerified ? 'Verified Personnel' : 'Awaiting Audit'}
                  </Text>
                </View>
              </View>
              <View style={styles.contactRow}>
                <MailIcon size={13} color={colors.primary} />
                <Text style={styles.contactText}>{profile.email}</Text>
              </View>
              <View style={styles.contactRow}>
                <PhoneIcon size={13} color={colors.primary} />
                <Text style={styles.contactText}>{profile.phone}</Text>
              </View>
              <View style={styles.contactRow}>
                <MapPinIcon size={13} color={colors.primary} />
                <Text style={styles.contactText} numberOfLines={1}>
                  {profile.address}
                </Text>
              </View>
            </View>
          </View>
        </View>

        {/* Tabs */}
        <View style={styles.segmented}>
          {(
            [
              { id: 'overview', label: 'Overview' },
              { id: 'documents', label: 'Documents' },
              { id: 'edit', label: 'Update Profile' },
            ] as const
          ).map(tab => (
            <TouchableOpacity
              key={tab.id}
              onPress={() => setActiveTab(tab.id)}
              testID={`hr-profile-tab-${tab.id}`}
              style={[styles.segBtn, activeTab === tab.id && styles.segBtnActive]}
            >
              <Text
                style={[
                  styles.segText,
                  activeTab === tab.id && styles.segTextActive,
                ]}
              >
                {tab.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {activeTab === 'overview' && (
          <>
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Personal Information</Text>
              {[
                ['Employee ID', profile.employeeId],
                ['Full Name', profile.name],
                ['Email Address', profile.email],
                ['Mobile Phone', profile.phone || 'N/A'],
                ['Current Residence', profile.address || 'N/A'],
                ['Marital Status', profile.isMarried ? 'Married' : 'Single'],
                ...(profile.isMarried
                  ? [['Anniversary Date', profile.marriageAnniversary || 'N/A']]
                  : []),
              ].map(([k, v]) => (
                <View key={k} style={styles.infoRow}>
                  <Text style={styles.infoLabel}>{k}</Text>
                  <Text style={styles.infoVal}>{v}</Text>
                </View>
              ))}
            </View>

            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Financial Profile</Text>
              {[
                ['Bank Name', profile.bankName || 'N/A'],
                ['IFSC Code', profile.bankIFSC || 'N/A'],
                ['Account Number', profile.bankAccountNumber || 'N/A'],
                ['PAN Number', profile.panNumber || 'N/A'],
                ['PF Number', profile.pfNumber || 'N/A'],
                ['UAN Number', profile.uanNumber || 'N/A'],
              ].map(([k, v]) => (
                <View key={k} style={styles.infoRow}>
                  <Text style={styles.infoLabel}>{k}</Text>
                  <Text style={styles.infoVal}>{v}</Text>
                </View>
              ))}
            </View>

            {!hideOrganizationHierarchy && (
              <View style={styles.card}>
                <Text style={styles.sectionTitle}>Organization Hierarchy</Text>
                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Reporting Manager</Text>
                  <Text style={styles.infoVal}>
                    {profile.reportingManager?.name || 'Admin'}
                  </Text>
                </View>
                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Administrative Reporting</Text>
                  <Text style={styles.infoVal}>
                    {profile.administrativeReporting?.name || 'Admin'}
                  </Text>
                </View>
              </View>
            )}
          </>
        )}

        {activeTab === 'documents' && (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Documents Repository (9)</Text>
            {(Object.keys(HR_DOCUMENT_LABELS) as HRDocumentKey[]).map(key => {
              const doc = profile.documents[key];
              const status = !doc?.path
                ? 'Not Uploaded'
                : doc.verified
                ? 'Verified'
                : doc.rejectionReason
                ? 'Rejected'
                : 'Pending';
              return (
                <View key={key} style={styles.docRow}>
                  <View style={styles.docMain}>
                    <Text style={styles.docTitle}>{HR_DOCUMENT_LABELS[key]}</Text>
                    <Text
                      style={
                        doc?.rejectionReason ? styles.docRejectReason : styles.docSub
                      }
                    >
                      {doc?.rejectionReason
                        ? `Rejected: ${doc.rejectionReason}`
                        : doc?.path
                        ? 'Uploaded to ImageKit'
                        : 'Pending upload'}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.statusBadge,
                      status === 'Verified'
                        ? styles.badgeGreen
                        : status === 'Rejected'
                        ? styles.badgeRed
                        : styles.badgeAmber,
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusBadgeText,
                        status === 'Verified'
                          ? styles.textGreen
                          : status === 'Rejected'
                          ? styles.textRed
                          : styles.textAmber,
                      ]}
                    >
                      {status}
                    </Text>
                  </View>
                </View>
              );
            })}
          </View>
        )}

        {activeTab === 'edit' && (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Update Profile & Documents</Text>
            {(
              [
                ['employeeId', 'Employee ID'],
                ['phone', 'Mobile Phone *'],
                ['address', 'Current Residence'],
                ['bankName', 'Bank Name'],
                ['bankIFSC', 'Bank IFSC'],
                ['bankAccountNumber', 'Bank Account Number'],
                ['panNumber', 'PAN Number'],
                ['pfNumber', 'PF Number'],
                ['uanNumber', 'UAN Number'],
              ] as const
            ).map(([field, label]) => (
              <View key={field}>
                <Text style={styles.label}>{label}</Text>
                <TextInput
                  value={form[field]}
                  onChangeText={val => setForm(prev => ({ ...prev, [field]: val }))}
                  style={styles.input}
                />
              </View>
            ))}

            <View style={styles.switchRow}>
              <Text style={styles.switchLabel}>Married</Text>
              <Switch
                value={form.isMarried}
                onValueChange={val => setForm(prev => ({ ...prev, isMarried: val }))}
                trackColor={{ false: colors.border, true: colors.primary }}
              />
            </View>
            {form.isMarried && (
              <>
                <Text style={styles.label}>Marriage Anniversary (DD/MM/YYYY)</Text>
                <TextInput
                  value={form.marriageAnniversary}
                  onChangeText={val =>
                    setForm(prev => ({ ...prev, marriageAnniversary: val }))
                  }
                  placeholder="DD/MM/YYYY"
                  placeholderTextColor={colors.textMuted}
                  style={styles.input}
                />
              </>
            )}

            <Text style={styles.label}>Re-upload Documents</Text>
            <View style={styles.uploadWrap}>
              {(Object.keys(HR_DOCUMENT_LABELS) as HRDocumentKey[]).map(key => {
                const queued = queuedUploads.includes(key);
                return (
                  <TouchableOpacity
                    key={key}
                    onPress={() => handleQueueUpload(key)}
                    style={[styles.uploadChip, queued && styles.uploadChipActive]}
                  >
                    <UploadIcon size={12} color={queued ? '#FFFFFF' : colors.primary} />
                    <Text
                      style={[
                        styles.uploadChipText,
                        queued && styles.uploadChipTextActive,
                      ]}
                    >
                      {HR_DOCUMENT_LABELS[key]}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <TouchableOpacity
              onPress={handleSaveProfile}
              disabled={saving}
              testID="hr-profile-save-btn"
              style={styles.saveBtn}
            >
              {saving ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <>
                  <CheckCircleIcon size={16} color="#FFFFFF" />
                  <Text style={styles.saveBtnText}>Save Profile Changes</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>
    </View>
  );
};

const getStyles = createThemedStyles(() => ({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: 14, paddingBottom: 28, gap: 12 },
  loaderWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 },
  loaderText: { fontSize: 13, color: colors.textSecondary, fontWeight: '600' },
  heroCard: {
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  heroStrip: { height: 6, backgroundColor: colors.primary },
  heroBody: { flexDirection: 'row', gap: 12, padding: 14, alignItems: 'center' },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 16,
    backgroundColor: colors.tealBadgeBg,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    overflow: 'hidden',
  },
  avatarImage: {
    width: '100%',
    height: '100%',
  },
  verifiedDot: {
    position: 'absolute',
    bottom: -4,
    right: -4,
    backgroundColor: '#10B981',
    borderRadius: 99,
    padding: 4,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  heroInfo: { flex: 1, gap: 4 },
  heroName: { fontSize: 17.5, fontWeight: '900', color: colors.textPrimary },
  badgesRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  deptBadge: {
    backgroundColor: colors.background,
    borderRadius: 7,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderWidth: 1,
    borderColor: colors.border,
  },
  deptBadgeText: { fontSize: 10.5, fontWeight: '700', color: colors.textSecondary },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 99 },
  badgeGreen: { backgroundColor: '#ECFDF5' },
  badgeAmber: { backgroundColor: '#FFFBEB' },
  badgeRed: { backgroundColor: colors.dangerBg },
  statusBadgeText: { fontSize: 10.5, fontWeight: '800' },
  textGreen: { color: '#15803D' },
  textAmber: { color: '#B45309' },
  textRed: { color: colors.dangerText },
  contactRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  contactText: { fontSize: 12, color: colors.textSecondary, flex: 1 },
  segmented: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 4,
    gap: 4,
  },
  segBtn: { flex: 1, paddingVertical: 9, borderRadius: 9, alignItems: 'center' },
  segBtnActive: { backgroundColor: colors.primary },
  segText: { fontSize: 12, fontWeight: '800', color: colors.textSecondary },
  segTextActive: { color: '#FFFFFF' },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    gap: 8,
  },
  sectionTitle: { fontSize: 15, fontWeight: '900', color: colors.textPrimary, marginBottom: 2 },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 7,
    borderBottomWidth: 1,
    borderBottomColor: colors.background,
    gap: 10,
  },
  infoLabel: { fontSize: 12.5, fontWeight: '700', color: colors.textSecondary },
  infoVal: {
    fontSize: 12.5,
    fontWeight: '800',
    color: colors.textPrimary,
    flexShrink: 1,
    textAlign: 'right',
  },
  docRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.background,
    borderRadius: 11,
    padding: 10,
    gap: 8,
  },
  docMain: { flex: 1 },
  docTitle: { fontSize: 13, fontWeight: '800', color: colors.textPrimary },
  docSub: { fontSize: 11, color: colors.textSecondary },
  docRejectReason: { fontSize: 11, fontWeight: '700', color: colors.dangerText },
  label: { fontSize: 12, fontWeight: '800', color: colors.textSecondary, marginTop: 6 },
  input: {
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 11,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13.5,
    color: colors.textPrimary,
    marginTop: 4,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
  },
  switchLabel: { fontSize: 13, fontWeight: '700', color: colors.textPrimary },
  uploadWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
  uploadChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 99,
    borderWidth: 1,
    borderColor: colors.tealBadgeBorder,
    backgroundColor: colors.tealBadgeBg,
  },
  uploadChipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  uploadChipText: { fontSize: 11, fontWeight: '700', color: colors.primary },
  uploadChipTextActive: { color: '#FFFFFF' },
  saveBtn: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.primary,
    borderRadius: 12,
    paddingVertical: 12,
  },
  saveBtnText: { fontSize: 13.5, fontWeight: '800', color: '#FFFFFF' },
  errorText: { fontSize: 13, fontWeight: '600', color: colors.dangerText, textAlign: 'center' },
  retryBtn: {
    marginTop: 6,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: colors.primary,
  },
  retryBtnText: { fontSize: 12.5, fontWeight: '800', color: '#FFFFFF' },
}));
