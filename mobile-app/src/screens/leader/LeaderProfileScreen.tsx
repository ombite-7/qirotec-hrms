import React, { useCallback, useEffect, useState } from 'react';
import {
  Image,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  BuildingIcon,
  FileTextIcon,
  LandmarkIcon,
  MailIcon,
  MapPinIcon,
  PencilIcon,
  PhoneIcon,
  ShieldCheckIcon,
  UserIcon,
} from '../../components/common/AppIcons';
import { DatePickerModal } from '../../components/common/DatePickerModal';
import { SelectModal, SelectOption } from '../../components/common/SelectModal';
import { EmployeeDocumentsSection } from '../../components/employee/EmployeeDocumentsSection';
import {
  getLeaderProfileApi,
  updateLeaderProfileApi,
  UploadableFilePart,
} from '../../services/api/leaderApi';
import {
  EmployeeDocumentKey,
  EmployeeProfile,
  ReportingPerson,
} from '../../services/mockEmployeeService';
import { colors } from '../../theme/colors';
import { convertDMYToYMD, formatDMY } from '../../utils/dateUtils';
import { createThemedStyles } from '../../theme/themedStyles';

interface LeaderProfileScreenProps {
  userName: string;
  userEmail: string;
  userRole?: string;
  userPosition?: string;
  onShowToast: (type: 'success' | 'error' | 'info', message: string) => void;
}

type ProfileSubTab = 'overview' | 'documents' | 'edit';

const MARITAL_OPTIONS: SelectOption<string>[] = [
  { label: 'Single', value: 'false' },
  { label: 'Married', value: 'true' },
];

const shouldShowTechnicalReporting = (profile: EmployeeProfile | null): boolean => {
  const role = String(profile?.role || '')
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_');
  const pos = String(profile?.position || '')
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_');
  return (
    !['hr', 'team_lead', 'leader'].includes(role) &&
    !['hr', 'ba', 'team_lead'].includes(pos)
  );
};

export const LeaderProfileScreen: React.FC<LeaderProfileScreenProps> = ({
  userName,
  userEmail,
  userRole: _userRole,
  userPosition: _userPosition,
  onShowToast,
}) => {
  const styles = getStyles();
  const [profile, setProfile] = useState<EmployeeProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [activeTab, setActiveTab] = useState<ProfileSubTab>('overview');

  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [bankIFSC, setBankIFSC] = useState('');
  const [bankAccountNumber, setBankAccountNumber] = useState('');
  const [isMarried, setIsMarried] = useState(false);
  const [marriageAnniversaryDMY, setMarriageAnniversaryDMY] = useState('');
  const [stagedFiles, setStagedFiles] = useState<
    Partial<Record<EmployeeDocumentKey, UploadableFilePart | null>>
  >({});

  const syncFormFromProfile = (res: EmployeeProfile) => {
    setPhone(res.phone || '');
    setAddress(res.address || '');
    setBankIFSC(res.documents?.bankIFSC || res.bankIFSC || '');
    setBankAccountNumber(
      res.documents?.bankAccountNumber || res.bankAccount || '',
    );
    setIsMarried(Boolean(res.isMarried));
    setMarriageAnniversaryDMY(
      res.marriageAnniversary ? formatDMY(res.marriageAnniversary) : '',
    );
  };

  const fetchProfile = useCallback(async () => {
    setLoadError('');
    try {
      const res = await getLeaderProfileApi();
      setProfile(res);
      syncFormFromProfile(res);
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

  const submitUpdate = async () => {
    if (uploading) return;
    setUploading(true);
    try {
      const uploadedDocuments: Partial<
        Record<EmployeeDocumentKey, UploadableFilePart>
      > = {};
      (Object.keys(stagedFiles) as EmployeeDocumentKey[]).forEach(key => {
        const file = stagedFiles[key];
        if (file) {
          uploadedDocuments[key] = file;
        }
      });

      const updated = await updateLeaderProfileApi({
        phone,
        address,
        bankIFSC,
        bankAccountNumber,
        isMarried,
        marriageAnniversary:
          isMarried && marriageAnniversaryDMY
            ? convertDMYToYMD(marriageAnniversaryDMY)
            : null,
        uploadedDocuments:
          Object.keys(uploadedDocuments).length > 0
            ? uploadedDocuments
            : undefined,
      });

      setProfile(updated);
      syncFormFromProfile(updated);
      setStagedFiles({});
      onShowToast('success', 'Profile updated successfully');
    } catch (err) {
      onShowToast(
        'error',
        err instanceof Error ? err.message : 'Update failed',
      );
    } finally {
      setUploading(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingWrap}>
        <Text style={styles.loadingText}>Loading leader profile...</Text>
      </View>
    );
  }

  if (loadError && !profile) {
    return (
      <View style={styles.loadingWrap}>
        <Text style={styles.loadingText}>{loadError}</Text>
        <TouchableOpacity
          onPress={() => {
            setLoading(true);
            fetchProfile();
          }}
          style={[styles.saveBtn, styles.retryBtn]}
        >
          <Text style={styles.saveBtnText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const avatarUri = profile?.documents?.passportPhoto?.path;
  const maskedAccount = profile?.documents?.bankAccountNumber
    ? `•••• •••• ${profile.documents.bankAccountNumber.slice(-4)}`
    : profile?.bankAccount
      ? `•••• •••• ${profile.bankAccount.slice(-4)}`
      : 'NOT PROVIDED';

  const reportingChain: {
    label: string;
    person?: ReportingPerson;
    fallbackRole: string;
  }[] = [
    {
      label: 'Reporting Manager',
      person: profile?.reportingManager,
      fallbackRole: 'Primary Approver',
    },
    ...(shouldShowTechnicalReporting(profile)
      ? [
          {
            label: 'Technical Reporting',
            person: profile?.technicalReporting,
            fallbackRole: 'Functional Lead',
          },
        ]
      : []),
    {
      label: 'Administrative Reporting',
      person: profile?.administrativeReporting,
      fallbackRole: 'Compliance Controller',
    },
  ];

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
            fetchProfile();
          }}
          colors={[colors.primary]}
        />
      }
    >
      {/* Compact Profile Header Card matching pages/leader/Profile.jsx */}
      <View style={styles.headerCard}>
        <View style={styles.accentStrip} />
        <View style={styles.headerBody}>
          <View style={styles.avatarContainer}>
            {avatarUri ? (
              <Image
                source={{ uri: avatarUri }}
                style={styles.avatarImg}
                resizeMode="cover"
              />
            ) : (
              <View style={styles.avatarFallback}>
                <UserIcon size={34} color={colors.textMuted} />
              </View>
            )}
            {profile?.profileVerified && (
              <View style={styles.verifiedCornerBadge}>
                <ShieldCheckIcon size={13} color="#FFFFFF" />
              </View>
            )}
          </View>

          <View style={styles.headerInfo}>
            <View style={styles.nameRow}>
              <Text style={styles.profileName}>{profile?.name || userName}</Text>
              <View
                style={[
                  styles.verifyPill,
                  profile?.profileVerified
                    ? styles.verifyPillDone
                    : styles.verifyPillPending,
                ]}
              >
                <Text
                  style={[
                    styles.verifyPillText,
                    profile?.profileVerified
                      ? styles.verifyPillDoneText
                      : styles.verifyPillPendingText,
                  ]}
                >
                  {profile?.profileVerified
                    ? 'Verified Leader'
                    : 'Awaiting Audit'}
                </Text>
              </View>
            </View>

            <View style={styles.badgeRow}>
              <View style={styles.greyChip}>
                <Text style={styles.greyChipText}>
                  {profile?.position || 'Team Leader'}
                </Text>
              </View>
              {profile?.department ? (
                <View style={styles.greyChip}>
                  <Text style={styles.greyChipText}>
                    Department: {profile.department}
                  </Text>
                </View>
              ) : null}
            </View>

            <View style={styles.contactLines}>
              <View style={styles.contactLine}>
                <MailIcon size={13} color={colors.primary} />
                <Text style={styles.contactText}>
                  {profile?.email || userEmail}
                </Text>
              </View>
              {profile?.phone ? (
                <View style={styles.contactLine}>
                  <PhoneIcon size={13} color={colors.primary} />
                  <Text style={styles.contactText}>{profile.phone}</Text>
                </View>
              ) : null}
              {profile?.address ? (
                <View style={styles.contactLine}>
                  <MapPinIcon size={13} color={colors.primary} />
                  <Text style={styles.contactText} numberOfLines={1}>
                    {profile.address}
                  </Text>
                </View>
              ) : null}
            </View>
          </View>
        </View>
      </View>

      {/* 3 Sub-Tabs */}
      <View style={styles.tabsRow}>
        {(
          [
            { id: 'overview', label: 'Overview', icon: UserIcon },
            { id: 'documents', label: 'Documents Repository', icon: FileTextIcon },
            { id: 'edit', label: 'Update Profile', icon: PencilIcon },
          ] as const
        ).map(tab => {
          const active = activeTab === tab.id;
          const IconComp = tab.icon;
          return (
            <TouchableOpacity
              key={tab.id}
              onPress={() => setActiveTab(tab.id)}
              testID={`leader-profile-tab-${tab.id}`}
              style={[styles.subTabBtn, active && styles.subTabBtnActive]}
            >
              <IconComp
                size={14}
                color={active ? colors.primary : colors.textSecondary}
              />
              <Text
                style={[styles.subTabLabel, active && styles.subTabLabelActive]}
                numberOfLines={1}
              >
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {activeTab === 'overview' && (
        <View style={styles.tabPanelGap}>
          {/* Personal Information */}
          <View style={styles.sectionCard}>
            <View style={styles.sectionHeader}>
              <UserIcon size={18} color={colors.primary} />
              <Text style={styles.sectionTitle}>Personal Information</Text>
            </View>
            <View style={styles.infoGrid}>
              {[
                { label: 'Full Name', value: profile?.name || 'N/A' },
                { label: 'Email Address', value: profile?.email || 'N/A' },
                { label: 'Mobile Phone', value: profile?.phone || 'N/A' },
                { label: 'Current Residence', value: profile?.address || 'N/A' },
                {
                  label: 'Marital Status',
                  value: profile?.isMarried ? 'Married' : 'Single',
                },
                ...(profile?.isMarried
                  ? [
                      {
                        label: 'Anniversary Date',
                        value: profile.marriageAnniversary
                          ? formatDMY(profile.marriageAnniversary)
                          : 'N/A',
                      },
                    ]
                  : []),
              ].map(field => (
                <View key={field.label} style={styles.infoCell}>
                  <Text style={styles.infoLabel}>{field.label}</Text>
                  <Text style={styles.infoVal}>{field.value}</Text>
                </View>
              ))}
            </View>
          </View>

          {/* Financial Profile */}
          <View style={styles.sectionCard}>
            <View style={styles.sectionHeader}>
              <LandmarkIcon size={18} color={colors.primary} />
              <Text style={styles.sectionTitle}>Financial Profile</Text>
            </View>
            <View style={styles.financeBoxes}>
              <View style={styles.financeBox}>
                <Text style={styles.infoLabel}>BANK IFSC CODE</Text>
                <Text style={styles.financeVal}>
                  {profile?.documents?.bankIFSC ||
                    profile?.bankIFSC ||
                    'NOT PROVIDED'}
                </Text>
              </View>
              <View style={styles.financeBox}>
                <Text style={styles.infoLabel}>BANK ACCOUNT NUMBER</Text>
                <Text style={styles.financeVal}>{maskedAccount}</Text>
              </View>
            </View>
          </View>

          {/* Organization Hierarchy */}
          <View style={styles.sectionCard}>
            <View style={styles.sectionHeader}>
              <BuildingIcon size={18} color={colors.primary} />
              <Text style={styles.sectionTitle}>Organization Hierarchy</Text>
            </View>
            <View style={styles.chainList}>
              {reportingChain.map(chain => (
                <View key={chain.label} style={styles.chainRow}>
                  <View style={styles.chainAvatar}>
                    <Text style={styles.chainAvatarText}>
                      {(chain.person?.name || '?').charAt(0).toUpperCase()}
                    </Text>
                  </View>
                  <View style={styles.chainInfo}>
                    <Text style={styles.infoLabel}>{chain.label}</Text>
                    <Text style={styles.chainName}>
                      {chain.person?.name || 'Unassigned'}
                    </Text>
                    <Text style={styles.chainEmail}>
                      {chain.person?.email || chain.fallbackRole}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          </View>
        </View>
      )}

      {activeTab === 'documents' && (
        <EmployeeDocumentsSection
          profile={profile}
          stagedFiles={stagedFiles}
          uploading={uploading}
          onStageFile={(key, file) =>
            setStagedFiles(prev => ({ ...prev, [key]: file }))
          }
          onCommitFiles={submitUpdate}
          onShowToast={onShowToast}
        />
      )}

      {activeTab === 'edit' && (
        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Personnel Information Update</Text>
          <Text style={styles.formSub}>
            Update your primary contact information, residence, marital details,
            and bank credentials.
          </Text>

          <View style={styles.formGap}>
            <View style={styles.fieldGroup}>
              <Text style={styles.infoLabel}>PRIMARY CONTACT NUMBER</Text>
              <TextInput
                value={phone}
                onChangeText={setPhone}
                placeholder="Enter mobile phone number"
                placeholderTextColor={colors.textMuted}
                testID="leader-profile-phone-input"
                style={styles.textInput}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.infoLabel}>CURRENT RESIDENCE ADDRESS</Text>
              <TextInput
                value={address}
                onChangeText={setAddress}
                placeholder="Enter current residential address"
                placeholderTextColor={colors.textMuted}
                testID="leader-profile-address-input"
                style={styles.textInput}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.infoLabel}>MARITAL STATUS</Text>
              <SelectModal
                value={String(isMarried)}
                options={MARITAL_OPTIONS}
                onChange={val => setIsMarried(val === 'true')}
                title="Marital Status"
              />
            </View>

            {isMarried && (
              <View style={styles.fieldGroup}>
                <Text style={styles.infoLabel}>ANNIVERSARY DATE</Text>
                <DatePickerModal
                  value={marriageAnniversaryDMY}
                  onChange={setMarriageAnniversaryDMY}
                  placeholder="DD/MM/YYYY"
                />
              </View>
            )}

            <View style={styles.fieldGroup}>
              <Text style={styles.infoLabel}>BANK IFSC CODE</Text>
              <TextInput
                value={bankIFSC}
                onChangeText={setBankIFSC}
                autoCapitalize="characters"
                placeholder="Enter IFSC code (e.g. SBIN0001234)"
                placeholderTextColor={colors.textMuted}
                testID="leader-profile-ifsc-input"
                style={styles.textInput}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.infoLabel}>BANK ACCOUNT NUMBER</Text>
              <TextInput
                value={bankAccountNumber}
                onChangeText={setBankAccountNumber}
                keyboardType="number-pad"
                placeholder="Enter account number"
                placeholderTextColor={colors.textMuted}
                testID="leader-profile-account-input"
                style={styles.textInput}
              />
            </View>

            <TouchableOpacity
              onPress={submitUpdate}
              disabled={uploading}
              activeOpacity={0.85}
              testID="leader-profile-save-btn"
              style={[styles.saveBtn, uploading && styles.btnDisabled]}
            >
              <Text style={styles.saveBtnText}>
                {uploading ? 'Updating...' : 'Save Changes'}
              </Text>
            </TouchableOpacity>
          </View>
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
    padding: 14,
    paddingBottom: 28,
    gap: 14,
  },
  loadingWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
  },
  loadingText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  headerCard: {
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  accentStrip: {
    height: 6,
    backgroundColor: colors.primary,
  },
  headerBody: {
    padding: 16,
    flexDirection: 'row',
    gap: 14,
    alignItems: 'center',
  },
  avatarContainer: {
    position: 'relative',
  },
  avatarImg: {
    width: 72,
    height: 72,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
  avatarFallback: {
    width: 72,
    height: 72,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  verifiedCornerBadge: {
    position: 'absolute',
    right: -4,
    bottom: -4,
    width: 24,
    height: 24,
    borderRadius: 9,
    backgroundColor: '#10B981',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerInfo: {
    flex: 1,
    gap: 6,
  },
  nameRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 7,
  },
  profileName: {
    fontSize: 19,
    fontWeight: '900',
    color: colors.textPrimary,
  },
  verifyPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 99,
    borderWidth: 1,
  },
  verifyPillDone: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
  },
  verifyPillPending: {
    backgroundColor: '#FFFBEB',
    borderColor: '#FDE68A',
  },
  verifyPillText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  verifyPillDoneText: { color: '#15803D' },
  verifyPillPendingText: { color: '#B45309' },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  greyChip: {
    backgroundColor: colors.background,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  greyChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  contactLines: {
    gap: 3,
  },
  contactLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  contactText: {
    flex: 1,
    fontSize: 12,
    color: colors.textSecondary,
  },
  tabsRow: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 4,
    gap: 4,
  },
  subTabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 9,
    paddingHorizontal: 6,
    borderRadius: 10,
  },
  subTabBtnActive: {
    backgroundColor: colors.tealBadgeBg,
  },
  subTabLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  subTabLabelActive: {
    color: colors.primary,
    fontWeight: '800',
  },
  tabPanelGap: {
    gap: 13,
  },
  sectionCard: {
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 15,
    gap: 11,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  infoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  infoCell: {
    width: '47%',
    gap: 2,
  },
  infoLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    color: colors.textMuted,
  },
  infoVal: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  financeBoxes: {
    gap: 9,
  },
  financeBox: {
    backgroundColor: colors.background,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12,
    gap: 4,
  },
  financeVal: {
    fontSize: 13.5,
    fontWeight: '800',
    color: colors.textPrimary,
    letterSpacing: 0.6,
  },
  chainList: {
    gap: 8,
  },
  chainRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    backgroundColor: colors.background,
    borderRadius: 12,
    padding: 11,
  },
  chainAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.tealBadgeBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chainAvatarText: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.primary,
  },
  chainInfo: {
    flex: 1,
    gap: 1,
  },
  chainName: {
    fontSize: 13.5,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  chainEmail: {
    fontSize: 11.5,
    color: colors.textSecondary,
  },
  formSub: {
    fontSize: 12.5,
    color: colors.textSecondary,
    lineHeight: 18,
  },
  formGap: {
    gap: 11,
  },
  fieldGroup: {
    gap: 4,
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
  saveBtn: {
    backgroundColor: colors.primary,
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
    marginTop: 4,
  },
  btnDisabled: {
    opacity: 0.55,
  },
  saveBtnText: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  retryBtn: {
    marginTop: 12,
    paddingHorizontal: 22,
  },
}));
