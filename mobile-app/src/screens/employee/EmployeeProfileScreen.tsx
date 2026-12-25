import React, { useCallback, useEffect, useState } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Platform,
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
  PhoneIcon,
  ShieldCheckIcon,
  UserIcon,
} from '../../components/common/AppIcons';
import { DatePickerModal } from '../../components/common/DatePickerModal';
import { SelectModal, SelectOption } from '../../components/common/SelectModal';
import { EmployeeDocumentsSection } from '../../components/employee/EmployeeDocumentsSection';
import {
  getEmployeeProfileApi,
  updateEmployeeProfileApi,
  UploadableFilePart,
} from '../../services/api/employeeApi';
import {
  EmployeeDocumentKey,
  EmployeeProfile,
  shouldShowTechnicalReporting,
} from '../../services/mockEmployeeService';
import { colors } from '../../theme/colors';
import { convertDMYToYMD, formatDMY } from '../../utils/dateUtils';
import { createThemedStyles } from '../../theme/themedStyles';

export type ProfileSubTab = 'overview' | 'documents' | 'edit';

interface EmployeeProfileScreenProps {
  userName?: string;
  userEmail?: string;
  initialSubTab?: ProfileSubTab;
  onShowToast: (type: 'success' | 'error' | 'info', message: string) => void;
}

const MARITAL_OPTIONS: SelectOption<string>[] = [
  { label: 'Single', value: 'false' },
  { label: 'Married', value: 'true' },
];

export const EmployeeProfileScreen: React.FC<EmployeeProfileScreenProps> = ({
  userName,
  userEmail: _userEmail,
  initialSubTab = 'overview',
  onShowToast,
}) => {
  const styles = getStyles();
  const [profile, setProfile] = useState<EmployeeProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [activeTab, setActiveTab] = useState<ProfileSubTab>(initialSubTab);

  const [formData, setFormData] = useState({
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

  const [stagedFiles, setStagedFiles] = useState<
    Partial<Record<EmployeeDocumentKey, UploadableFilePart | null>>
  >({});
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    setActiveTab(initialSubTab);
  }, [initialSubTab]);

  const populateForm = (response: EmployeeProfile) => {
    const autoEmpId =
      response.employeeId && response.employeeId.startsWith('QT-')
        ? response.employeeId
        : response._id
          ? `QT-${response._id.slice(-6).toUpperCase()}`
          : '';
    setFormData({
      employeeId: autoEmpId,
      phone: response.phone || '',
      address: response.address || '',
      bankName: response.bankName || response.documents?.bankName || '',
      bankIFSC: response.bankIFSC || response.documents?.bankIFSC || '',
      bankAccountNumber:
        response.bankAccount || response.documents?.bankAccountNumber || '',
      panNumber: response.panNumber || response.documents?.panNumber || '',
      pfNumber: response.pfNumber || '',
      uanNumber: response.uanNumber || '',
      isMarried: Boolean(response.isMarried),
      marriageAnniversary: response.marriageAnniversary
        ? formatDMY(response.marriageAnniversary)
        : '',
    });
  };

  const fetchProfile = useCallback(async () => {
    setLoadError('');
    try {
      const response = await getEmployeeProfileApi();
      setProfile(response);
      populateForm(response);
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

  const handleSubmit = async () => {
    setUploading(true);
    try {
      const uploadedDocuments: Partial<
        Record<EmployeeDocumentKey, UploadableFilePart>
      > = {};
      (Object.keys(stagedFiles) as EmployeeDocumentKey[]).forEach(key => {
        const f = stagedFiles[key];
        if (f) uploadedDocuments[key] = f;
      });

      const anniversaryYMD =
        formData.isMarried && formData.marriageAnniversary
          ? convertDMYToYMD(formData.marriageAnniversary)
          : null;

      const updated = await updateEmployeeProfileApi({
        employeeId: formData.employeeId,
        phone: formData.phone,
        address: formData.address,
        bankName: formData.bankName,
        bankIFSC: formData.bankIFSC,
        bankAccountNumber: formData.bankAccountNumber,
        panNumber: formData.panNumber,
        pfNumber: formData.pfNumber,
        uanNumber: formData.uanNumber,
        isMarried: formData.isMarried,
        marriageAnniversary: anniversaryYMD,
        uploadedDocuments:
          Object.keys(uploadedDocuments).length > 0
            ? uploadedDocuments
            : undefined,
      });

      setProfile(updated);
      populateForm(updated);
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

  const initials = (profile?.name || userName || 'E')
    .split(' ')
    .filter(Boolean)
    .map(part => part[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  const rawAccNo = profile?.documents?.bankAccountNumber || profile?.bankAccount || '';
  const maskedAccount = rawAccNo
    ? `•••• •••• ${rawAccNo.slice(-4)}`
    : 'NOT PROVIDED';

  const reportingChain = [
    {
      label: 'Reporting Manager',
      person: profile?.reportingManager,
      role: 'Primary Approver',
    },
    ...(shouldShowTechnicalReporting(profile)
      ? [
          {
            label: 'Technical Reporting',
            person: profile?.technicalReporting,
            role: 'Functional Lead',
          },
        ]
      : []),
    {
      label: 'Administrative Reporting',
      person: profile?.administrativeReporting,
      role: 'Compliance Controller',
    },
  ];

  if (loading) {
    return (
      <View style={styles.loadingScreen}>
        <Text style={styles.loadingText}>Loading profile...</Text>
      </View>
    );
  }

  if (loadError && !profile) {
    return (
      <View style={styles.loadingScreen}>
        <Text style={styles.loadingText}>{loadError}</Text>
        <TouchableOpacity
          onPress={() => {
            setLoading(true);
            fetchProfile();
          }}
          style={styles.retryBtn}
        >
          <Text style={styles.saveBtnText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.scroll}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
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
      {/* Profile Header Card (matches Profile.jsx) */}
      <View style={styles.headerCard}>
        <View style={styles.topGradientBar} />
        <View style={styles.headerInner}>
          <View style={styles.avatarWrap}>
            <View style={styles.avatarBox}>
              {profile?.documents?.passportPhoto?.path ? (
                <Image
                  source={{ uri: profile.documents.passportPhoto.path }}
                  style={styles.avatarImage}
                  resizeMode="cover"
                />
              ) : (
                <Text style={styles.avatarInitials}>{initials}</Text>
              )}
            </View>
            {Boolean(profile?.profileVerified) && (
              <View style={styles.verifiedShield}>
                <ShieldCheckIcon size={14} color="#FFFFFF" />
              </View>
            )}
          </View>

          <View style={styles.nameRow}>
            <Text style={styles.profileName}>
              {profile?.name || userName || 'Employee'}
            </Text>
            <View
              style={[
                styles.verifyBadge,
                profile?.profileVerified
                  ? styles.verifyBadgeGreen
                  : styles.verifyBadgeAmber,
              ]}
            >
              <Text
                style={[
                  styles.verifyBadgeText,
                  profile?.profileVerified
                    ? styles.verifyBadgeTextGreen
                    : styles.verifyBadgeTextAmber,
                ]}
              >
                {profile?.profileVerified
                  ? 'Verified Personnel'
                  : 'Awaiting Audit'}
              </Text>
            </View>
          </View>

          <View style={styles.chipsRow}>
            <View style={styles.metaChip}>
              <Text style={styles.metaChipText}>
                {profile?.position || 'Employee'}
              </Text>
            </View>
            <View style={styles.metaChip}>
              <Text style={styles.metaChipText}>
                Department: {profile?.department || 'Employee'}
              </Text>
            </View>
          </View>

          <View style={styles.contactStrip}>
            <View style={styles.contactItem}>
              <MailIcon size={13} color={colors.primary} />
              <Text style={styles.contactText}>{profile?.email}</Text>
            </View>
            {Boolean(profile?.phone) && (
              <View style={styles.contactItem}>
                <PhoneIcon size={13} color={colors.primary} />
                <Text style={styles.contactText}>{profile?.phone}</Text>
              </View>
            )}
            {Boolean(profile?.address) && (
              <View style={styles.contactItem}>
                <MapPinIcon size={13} color={colors.primary} />
                <Text numberOfLines={1} style={styles.contactText}>
                  {profile?.address}
                </Text>
              </View>
            )}
          </View>
        </View>
      </View>

      {/* Tabs */}
      <View style={styles.tabsBar}>
        {[
          { id: 'overview' as const, label: 'Overview' },
          { id: 'documents' as const, label: 'Documents Repository' },
          { id: 'edit' as const, label: 'Update Profile' },
        ].map(tab => {
          const isActive = activeTab === tab.id;
          return (
            <TouchableOpacity
              key={tab.id}
              onPress={() => setActiveTab(tab.id)}
              testID={`profile-tab-${tab.id}`}
              style={[styles.tabItem, isActive && styles.tabItemActive]}
            >
              {tab.id === 'documents' ? (
                <FileTextIcon
                  size={15}
                  color={isActive ? colors.primary : colors.textSecondary}
                />
              ) : (
                <UserIcon
                  size={15}
                  color={isActive ? colors.primary : colors.textSecondary}
                />
              )}
              <Text
                style={[styles.tabLabel, isActive && styles.tabLabelActive]}
              >
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Tab Content */}
      {activeTab === 'overview' && (
        <View style={styles.tabGap}>
          {/* Personal Information */}
          <View style={styles.sectionCard}>
            <View style={styles.cardHeaderRow}>
              <UserIcon size={18} color={colors.primary} />
              <Text style={styles.cardTitle}>Personal Information</Text>
            </View>

            <View style={styles.infoGrid}>
              <View style={styles.infoCell}>
                <Text style={styles.infoLabel}>FULL NAME</Text>
                <Text style={styles.infoVal}>{profile?.name || 'N/A'}</Text>
              </View>
              <View style={styles.infoCell}>
                <Text style={styles.infoLabel}>EMAIL ADDRESS</Text>
                <Text style={styles.infoVal}>{profile?.email || 'N/A'}</Text>
              </View>
              <View style={styles.infoCell}>
                <Text style={styles.infoLabel}>MOBILE PHONE</Text>
                <Text style={styles.infoVal}>{profile?.phone || 'N/A'}</Text>
              </View>
              <View style={styles.infoCell}>
                <Text style={styles.infoLabel}>CURRENT RESIDENCE</Text>
                <Text style={styles.infoVal}>{profile?.address || 'N/A'}</Text>
              </View>
              <View style={styles.infoCell}>
                <Text style={styles.infoLabel}>MARITAL STATUS</Text>
                <Text style={styles.infoVal}>
                  {profile?.isMarried ? 'Married' : 'Single'}
                </Text>
              </View>
              {Boolean(profile?.isMarried) && (
                <View style={styles.infoCell}>
                  <Text style={styles.infoLabel}>ANNIVERSARY DATE</Text>
                  <Text style={styles.infoVal}>
                    {profile?.marriageAnniversary
                      ? formatDMY(profile.marriageAnniversary)
                      : 'N/A'}
                  </Text>
                </View>
              )}
            </View>
          </View>

          {/* Financial Profile */}
          <View style={styles.sectionCard}>
            <View style={styles.cardHeaderRow}>
              <LandmarkIcon size={18} color={colors.primary} />
              <Text style={styles.cardTitle}>Financial Profile</Text>
            </View>

            <View style={styles.financialStack}>
              <View style={styles.finBox}>
                <Text style={styles.finLabel}>BANK IFSC CODE</Text>
                <Text style={styles.finVal}>
                  {(
                    profile?.documents?.bankIFSC ||
                    profile?.bankIFSC ||
                    'NOT PROVIDED'
                  ).toUpperCase()}
                </Text>
              </View>
              <View style={styles.finBox}>
                <Text style={styles.finLabel}>BANK ACCOUNT NUMBER</Text>
                <Text style={styles.finVal}>{maskedAccount}</Text>
              </View>
            </View>
          </View>

          {/* Organization Hierarchy */}
          <View style={styles.sectionCard}>
            <View style={styles.cardHeaderRow}>
              <BuildingIcon size={18} color={colors.primary} />
              <Text style={styles.cardTitle}>Organization Hierarchy</Text>
            </View>

            <View style={styles.hierarchyStack}>
              {reportingChain.map(chain => (
                <View key={chain.label} style={styles.hierarchyRow}>
                  <View style={styles.hierarchyAvatar}>
                    <Text style={styles.hierarchyAvatarText}>
                      {chain.person?.name
                        ? chain.person.name.charAt(0).toUpperCase()
                        : '?'}
                    </Text>
                  </View>
                  <View style={styles.hierarchyCol}>
                    <Text style={styles.hierarchyLabel}>{chain.label}</Text>
                    <Text style={styles.hierarchyName}>
                      {chain.person?.name || 'Unassigned'}
                    </Text>
                    <Text style={styles.hierarchySub}>
                      {chain.person?.email || chain.role}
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
          onStageFile={handleStageFile}
          onCommitFiles={handleSubmit}
          onShowToast={onShowToast}
        />
      )}

      {activeTab === 'edit' && (
        <View style={styles.sectionCard}>
          <View style={styles.editIntro}>
            <Text style={styles.cardTitle}>Personnel Information Update</Text>
            <Text style={styles.editSub}>
              Update your primary contact information, residence, marital
              details, and bank credentials.
            </Text>
          </View>

          <View style={styles.formGap}>
            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>PRIMARY CONTACT NUMBER</Text>
              <TextInput
                value={formData.phone}
                onChangeText={val => setFormData(p => ({ ...p, phone: val }))}
                placeholder="Enter mobile phone number"
                placeholderTextColor={colors.textMuted}
                keyboardType="phone-pad"
                testID="profile-phone-input"
                style={styles.input}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>CURRENT RESIDENCE ADDRESS</Text>
              <TextInput
                value={formData.address}
                onChangeText={val => setFormData(p => ({ ...p, address: val }))}
                placeholder="Enter current residential address"
                placeholderTextColor={colors.textMuted}
                style={styles.input}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>MARITAL STATUS</Text>
              <SelectModal
                title="Marital Status"
                value={String(formData.isMarried)}
                options={MARITAL_OPTIONS}
                onChange={val =>
                  setFormData(p => ({
                    ...p,
                    isMarried: val === 'true',
                  }))
                }
              />
            </View>

            {formData.isMarried && (
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>ANNIVERSARY DATE</Text>
                <DatePickerModal
                  value={formData.marriageAnniversary}
                  onChange={val =>
                    setFormData(p => ({ ...p, marriageAnniversary: val }))
                  }
                  placeholder="DD/MM/YYYY"
                  maxDate={new Date()}
                />
              </View>
            )}

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>
                EMPLOYEE ID (AUTO-GENERATED)
              </Text>
              <TextInput
                value={formData.employeeId}
                editable={false}
                style={[styles.input, styles.inputDisabled]}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>BANK NAME</Text>
              <TextInput
                value={formData.bankName}
                onChangeText={val =>
                  setFormData(p => ({ ...p, bankName: val }))
                }
                placeholder="e.g. Canara Bank, HDFC Bank, SBI"
                placeholderTextColor={colors.textMuted}
                style={styles.input}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>BANK ACCOUNT NUMBER</Text>
              <TextInput
                value={formData.bankAccountNumber}
                onChangeText={val =>
                  setFormData(p => ({ ...p, bankAccountNumber: val }))
                }
                placeholder="Enter account number"
                placeholderTextColor={colors.textMuted}
                style={styles.input}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>BANK IFSC CODE</Text>
              <TextInput
                value={formData.bankIFSC}
                onChangeText={val =>
                  setFormData(p => ({ ...p, bankIFSC: val }))
                }
                placeholder="Enter IFSC code (e.g. SBIN0001234)"
                placeholderTextColor={colors.textMuted}
                autoCapitalize="characters"
                style={styles.input}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>PAN CARD NUMBER</Text>
              <TextInput
                value={formData.panNumber}
                onChangeText={val =>
                  setFormData(p => ({ ...p, panNumber: val.toUpperCase() }))
                }
                placeholder="e.g. BHDPH9879R"
                placeholderTextColor={colors.textMuted}
                autoCapitalize="characters"
                style={styles.input}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>PF NUMBER</Text>
              <TextInput
                value={formData.pfNumber}
                onChangeText={val =>
                  setFormData(p => ({ ...p, pfNumber: val }))
                }
                placeholder="e.g. MH/PUN/0012345/000/000000"
                placeholderTextColor={colors.textMuted}
                style={styles.input}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>PF UAN NUMBER</Text>
              <TextInput
                value={formData.uanNumber}
                onChangeText={val =>
                  setFormData(p => ({ ...p, uanNumber: val }))
                }
                placeholder="Enter 12-digit UAN"
                placeholderTextColor={colors.textMuted}
                keyboardType="numeric"
                style={styles.input}
              />
            </View>

            <View style={styles.saveFooter}>
              <TouchableOpacity
                onPress={handleSubmit}
                disabled={uploading}
                activeOpacity={0.85}
                testID="submit-profile-changes"
                style={[styles.saveBtn, uploading && styles.disabledBtn]}
              >
                <Text style={styles.saveBtnText}>
                  {uploading ? 'Updating...' : 'Save Changes →'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const getStyles = createThemedStyles(() => ({
  loadingScreen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
  },
  loadingText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  scroll: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: 16,
    gap: 14,
    paddingBottom: 28,
  },
  headerCard: {
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  topGradientBar: {
    height: 6,
    backgroundColor: colors.primary,
  },
  headerInner: {
    padding: 18,
    alignItems: 'center',
    gap: 10,
  },
  avatarWrap: {
    position: 'relative',
  },
  avatarBox: {
    width: 82,
    height: 82,
    borderRadius: 20,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImage: {
    width: '100%',
    height: '100%',
  },
  avatarInitials: {
    fontSize: 26,
    fontWeight: '900',
    color: colors.primary,
  },
  verifiedShield: {
    position: 'absolute',
    bottom: -4,
    right: -4,
    width: 26,
    height: 26,
    borderRadius: 9,
    backgroundColor: '#10B981',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  nameRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  profileName: {
    fontSize: 22,
    fontWeight: '900',
    color: colors.textPrimary,
  },
  verifyBadge: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  verifyBadgeGreen: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
  },
  verifyBadgeTextGreen: { color: '#047857' },
  verifyBadgeAmber: {
    backgroundColor: '#FFFBEB',
    borderColor: '#FDE68A',
  },
  verifyBadgeTextAmber: { color: '#B45309' },
  verifyBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
  },
  metaChip: {
    backgroundColor: '#F3F4F6',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 9,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  metaChipText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#4B5563',
  },
  contactStrip: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 12,
    marginTop: 2,
  },
  contactItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  contactText: {
    fontSize: 12.5,
    color: '#4B5563',
    fontWeight: '600',
  },
  tabsBar: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    gap: 6,
  },
  tabItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 11,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabItemActive: {
    borderBottomColor: colors.primary,
  },
  tabLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    color: colors.textSecondary,
    textAlign: 'center',
  },
  tabLabelActive: {
    color: colors.primary,
  },
  tabGap: {
    gap: 14,
  },
  sectionCard: {
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    gap: 14,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cardTitle: {
    fontSize: 16.5,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  infoGrid: {
    gap: 12,
  },
  infoCell: {
    gap: 2,
  },
  infoLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.textMuted,
    letterSpacing: 0.7,
  },
  infoVal: {
    fontSize: 13.5,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  financialStack: {
    gap: 10,
  },
  finBox: {
    backgroundColor: colors.background,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12,
    gap: 4,
  },
  finLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.textMuted,
    letterSpacing: 0.7,
  },
  finVal: {
    fontSize: 13.5,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  hierarchyStack: {
    gap: 10,
  },
  hierarchyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 10,
    borderRadius: 12,
    backgroundColor: colors.background,
  },
  hierarchyAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(18, 99, 126, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  hierarchyAvatarText: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.primary,
  },
  hierarchyCol: {
    flex: 1,
    gap: 1,
  },
  hierarchyLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  hierarchyName: {
    fontSize: 13.5,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  hierarchySub: {
    fontSize: 11,
    color: colors.textMuted,
  },
  editIntro: {
    gap: 3,
  },
  editSub: {
    fontSize: 12.5,
    color: colors.textSecondary,
    lineHeight: 18,
  },
  formGap: {
    gap: 12,
  },
  fieldGroup: {
    gap: 5,
  },
  fieldLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.textSecondary,
    letterSpacing: 0.7,
  },
  input: {
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
    paddingHorizontal: 12,
    fontSize: 13.5,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  inputDisabled: {
    backgroundColor: '#F3F4F6',
    color: colors.primary,
    fontWeight: '800',
  },
  saveFooter: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 12,
    alignItems: 'flex-end',
  },
  saveBtn: {
    backgroundColor: colors.primary,
    borderRadius: 12,
    paddingHorizontal: 22,
    paddingVertical: 12,
  },
  disabledBtn: {
    opacity: 0.55,
  },
  saveBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  retryBtn: {
    marginTop: 12,
    backgroundColor: colors.primary,
    borderRadius: 12,
    paddingHorizontal: 22,
    paddingVertical: 10,
  },
}));
