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
  BriefcaseIcon,
  CalendarIcon,
  MailIcon,
  MapPinIcon,
  PhoneIcon,
  SearchIcon,
} from '../../components/common/AppIcons';
import { SelectModal, SelectOption } from '../../components/common/SelectModal';
import { getLeaderContactDirectoryApi } from '../../services/api/leaderApi';
import { LeaderDirectoryEmployee } from '../../services/mockLeaderService';
import { colors } from '../../theme/colors';
import { formatDMY } from '../../utils/dateUtils';
import { formatRoleLabel } from '../../utils/roleRouting';
import { createThemedStyles } from '../../theme/themedStyles';

interface LeaderContactsScreenProps {
  initialPosition?: string;
  onClearFilter?: () => void;
  onShowToast: (type: 'success' | 'error' | 'info', message: string) => void;
}

const getInitials = (name?: string) =>
  (name || 'E')
    .split(' ')
    .filter(Boolean)
    .map(p => p[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

const formatSystemRole = (emp: LeaderDirectoryEmployee) => {
  const role = (emp.role || '').toLowerCase();
  if (role === 'hr') return 'HR';
  if (role === 'employee') return 'Employee';
  return formatRoleLabel(emp.role);
};

export const LeaderContactsScreen: React.FC<LeaderContactsScreenProps> = ({
  initialPosition = '',
  onClearFilter,
  onShowToast,
}) => {
  const styles = getStyles();
  const [results, setResults] = useState<LeaderDirectoryEmployee[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [positionFilter, setPositionFilter] = useState(initialPosition || '');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [selectedEmployee, setSelectedEmployee] =
    useState<LeaderDirectoryEmployee | null>(null);

  useEffect(() => {
    setPositionFilter(initialPosition || '');
  }, [initialPosition]);

  const loadDirectory = useCallback(async () => {
    setError('');
    try {
      const list = await getLeaderContactDirectoryApi('');
      setResults(list);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Employee directory is currently inaccessible.';
      setResults([]);
      setError(msg);
      onShowToast('error', msg);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [onShowToast]);

  useEffect(() => {
    loadDirectory();
  }, [loadDirectory]);

  const departmentOptions: SelectOption<string>[] = [
    { label: 'All Departments', value: '' },
    ...Array.from(
      new Set(results.map(e => e.department).filter(Boolean) as string[]),
    )
      .sort()
      .map(d => ({ label: d, value: d })),
  ];

  const positionOptions: SelectOption<string>[] = [
    { label: 'All Positions', value: '' },
    ...Array.from(
      new Set(results.map(e => e.position).filter(Boolean) as string[]),
    )
      .sort()
      .map(p => ({ label: p, value: p })),
  ];

  const roleMap = new Map<string, string>();
  results.forEach(emp => {
    if (emp.role && !roleMap.has(emp.role)) {
      roleMap.set(emp.role, formatSystemRole(emp));
    }
  });
  const roleOptions: SelectOption<string>[] = [
    { label: 'All User Roles', value: '' },
    ...Array.from(roleMap.entries())
      .sort((a, b) => a[1].localeCompare(b[1]))
      .map(([value, label]) => ({ label, value })),
  ];

  const statusOptions: SelectOption<string>[] = [
    { label: 'All Employment Statuses', value: '' },
    { label: 'Active', value: 'active' },
    { label: 'Inactive', value: 'inactive' },
  ];

  const query = searchTerm.trim().toLowerCase();
  const directoryResults = results.filter(emp => {
    const matchesSearch =
      !query ||
      [emp.name, emp.email, emp.phone, emp.department, emp.position].some(val =>
        String(val || '')
          .toLowerCase()
          .includes(query),
      );
    const matchesDept = !departmentFilter || emp.department === departmentFilter;
    const matchesPos = !positionFilter || emp.position === positionFilter;
    const matchesRole = !roleFilter || emp.role === roleFilter;
    const matchesStatus =
      !statusFilter ||
      (statusFilter === 'active'
        ? emp.isActive !== false
        : emp.isActive === false);
    return (
      matchesSearch &&
      matchesDept &&
      matchesPos &&
      matchesRole &&
      matchesStatus
    );
  });

  const hasFilters = Boolean(
    departmentFilter || positionFilter || roleFilter || statusFilter || searchTerm.trim(),
  );

  const handleClearFilters = () => {
    setSearchTerm('');
    setDepartmentFilter('');
    setPositionFilter('');
    setRoleFilter('');
    setStatusFilter('');
    onClearFilter?.();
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
            loadDirectory();
          }}
          colors={[colors.primary]}
        />
      }
    >
      <View style={styles.headerBlock}>
        <Text style={styles.pageTitle}>Employee Management</Text>
      </View>

      {/* Search & 4 Website Filters */}
      <View style={styles.filterCard}>
        <View style={styles.searchBox}>
          <SearchIcon size={16} color={colors.textMuted} />
          <TextInput
            value={searchTerm}
            onChangeText={setSearchTerm}
            placeholder="Search by Name, Email, Phone, or Department..."
            placeholderTextColor={colors.textMuted}
            testID="leader-contact-search-input"
            style={styles.searchInput}
          />
        </View>

        <View style={styles.filterRow}>
          <View style={styles.filterCol}>
            <Text style={styles.fieldLabel}>DEPARTMENT</Text>
            <SelectModal
              value={departmentFilter}
              options={departmentOptions}
              onChange={setDepartmentFilter}
              title="Filter by Department"
            />
          </View>
          <View style={styles.filterCol}>
            <Text style={styles.fieldLabel}>POSITION</Text>
            <SelectModal
              value={positionFilter}
              options={positionOptions}
              onChange={setPositionFilter}
              title="Filter by Position"
            />
          </View>
        </View>

        <View style={styles.filterRow}>
          <View style={styles.filterCol}>
            <Text style={styles.fieldLabel}>USER ROLE</Text>
            <SelectModal
              value={roleFilter}
              options={roleOptions}
              onChange={setRoleFilter}
              title="Filter by User Role"
            />
          </View>
          <View style={styles.filterCol}>
            <Text style={styles.fieldLabel}>EMPLOYMENT STATUS</Text>
            <SelectModal
              value={statusFilter}
              options={statusOptions}
              onChange={setStatusFilter}
              title="Filter by Employment Status"
            />
          </View>
        </View>

        {hasFilters && (
          <View style={styles.activeFilterBar}>
            <Text style={styles.activeFilterText}>Filters applied</Text>
            <TouchableOpacity
              onPress={handleClearFilters}
              testID="leader-contact-clear-filters"
            >
              <Text style={styles.clearFilterText}>Clear filters</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      {error ? (
        <View style={styles.errorCard}>
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity
            onPress={() => {
              setLoading(true);
              loadDirectory();
            }}
            style={styles.retryBtn}
          >
            <Text style={styles.retryBtnText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      {/* Personnel Directory Header */}
      <View style={styles.directoryBar}>
        <View style={styles.directoryTitleRow}>
          <BriefcaseIcon size={17} color={colors.primary} />
          <Text style={styles.directoryTitle}>Personnel Directory</Text>
        </View>
        <View style={styles.countChip}>
          <Text style={styles.countChipText}>
            {directoryResults.length} Employees
          </Text>
        </View>
      </View>

      {/* Directory List */}
      {loading ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyText}>Loading personnel directory...</Text>
        </View>
      ) : directoryResults.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyText}>No employees found</Text>
        </View>
      ) : (
        directoryResults.map(employee => {
          const isActive = employee.isActive !== false;
          return (
            <TouchableOpacity
              key={employee._id}
              activeOpacity={0.85}
              onPress={() => setSelectedEmployee(employee)}
              testID={`leader-contact-card-${employee._id}`}
              style={styles.empCard}
            >
              <View style={styles.empCardTop}>
                <View style={styles.avatarCircle}>
                  <Text style={styles.avatarText}>
                    {getInitials(employee.name)}
                  </Text>
                </View>

                <View style={styles.empInfoCol}>
                  <Text style={styles.empName}>
                    {employee.name || 'Anonymous'}
                  </Text>
                  <Text style={styles.empPos}>
                    {employee.position || 'Employee'}
                    {employee.department ? ` • ${employee.department}` : ''}
                  </Text>
                </View>

                <View
                  style={[
                    styles.statusBadge,
                    isActive ? styles.statusActiveBg : styles.statusInactiveBg,
                  ]}
                >
                  <Text
                    style={[
                      styles.statusBadgeText,
                      isActive
                        ? styles.statusActiveText
                        : styles.statusInactiveText,
                    ]}
                  >
                    {isActive ? 'Active' : 'Inactive'}
                  </Text>
                </View>
              </View>

              <View style={styles.contactMetaCol}>
                <View style={styles.metaRow}>
                  <MailIcon size={13} color={colors.textMuted} />
                  <Text style={styles.metaText}>{employee.email || '—'}</Text>
                </View>
                <View style={styles.metaRow}>
                  <PhoneIcon size={13} color={colors.textMuted} />
                  <Text style={styles.metaText}>{employee.phone || '—'}</Text>
                </View>
                <View style={styles.metaRow}>
                  <MapPinIcon size={13} color={colors.textMuted} />
                  <Text style={styles.metaText}>
                    {employee.address || 'Office'}
                  </Text>
                </View>
              </View>

              <View style={styles.tenureRow}>
                <View style={styles.metaRow}>
                  <CalendarIcon size={12} color={colors.textMuted} />
                  <Text style={styles.tenureText}>
                    Born:{' '}
                    {employee.dateOfBirth
                      ? formatDMY(employee.dateOfBirth)
                      : '—'}
                  </Text>
                </View>
                <Text style={styles.tenureText}>
                  Joined:{' '}
                  {employee.dateOfJoining
                    ? formatDMY(employee.dateOfJoining)
                    : 'TBD'}
                </Text>
              </View>
            </TouchableOpacity>
          );
        })
      )}

      {/* Employee Detail Modal */}
      <Modal
        visible={Boolean(selectedEmployee)}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedEmployee(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>
              {selectedEmployee?.name || 'Employee Details'}
            </Text>
            <Text style={styles.modalSub}>
              {selectedEmployee?.position || 'Employee'} •{' '}
              {selectedEmployee?.department || 'General'} (
              {selectedEmployee ? formatSystemRole(selectedEmployee) : ''})
            </Text>

            <View style={styles.detailBox}>
              <Text style={styles.detailLine}>
                Email: {selectedEmployee?.email || '—'}
              </Text>
              <Text style={styles.detailLine}>
                Phone: {selectedEmployee?.phone || '—'}
              </Text>
              <Text style={styles.detailLine}>
                Location: {selectedEmployee?.address || 'Office'}
              </Text>
              <Text style={styles.detailLine}>
                Joined:{' '}
                {selectedEmployee?.dateOfJoining
                  ? formatDMY(selectedEmployee.dateOfJoining)
                  : 'TBD'}
              </Text>
            </View>

            <View style={styles.modalActions}>
              {selectedEmployee?.phone ? (
                <TouchableOpacity
                  onPress={() =>
                    Linking.openURL(`tel:${selectedEmployee.phone}`)
                  }
                  style={styles.quickActionBtn}
                >
                  <PhoneIcon size={14} color={colors.primary} />
                  <Text style={styles.quickActionText}>Call</Text>
                </TouchableOpacity>
              ) : null}
              {selectedEmployee?.email ? (
                <TouchableOpacity
                  onPress={() =>
                    Linking.openURL(`mailto:${selectedEmployee.email}`)
                  }
                  style={styles.quickActionBtn}
                >
                  <MailIcon size={14} color={colors.primary} />
                  <Text style={styles.quickActionText}>Email</Text>
                </TouchableOpacity>
              ) : null}
              <TouchableOpacity
                onPress={() => setSelectedEmployee(null)}
                style={styles.closeBtn}
              >
                <Text style={styles.closeBtnText}>Close</Text>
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
    gap: 12,
  },
  headerBlock: {
    gap: 2,
  },
  pageTitle: {
    fontSize: 23,
    fontWeight: '900',
    color: colors.textPrimary,
    letterSpacing: -0.4,
  },
  filterCard: {
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 13,
    gap: 10,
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
    height: 42,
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
    letterSpacing: 0.5,
    color: colors.textSecondary,
  },
  activeFilterBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.infoBg,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.infoBorder,
    paddingHorizontal: 11,
    paddingVertical: 7,
  },
  activeFilterText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
  },
  clearFilterText: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.dangerText,
  },
  errorCard: {
    backgroundColor: colors.dangerBg,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.dangerBorder,
    padding: 11,
  },
  errorText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: colors.dangerText,
  },
  directoryBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  directoryTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  directoryTitle: {
    fontSize: 15.5,
    fontWeight: '900',
    color: colors.textPrimary,
  },
  countChip: {
    backgroundColor: colors.background,
    borderRadius: 99,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  countChipText: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.textSecondary,
  },
  emptyCard: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 26,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  empCard: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    gap: 10,
  },
  empCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  avatarCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.tealBadgeBg,
    borderWidth: 1,
    borderColor: colors.tealBadgeBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 13,
    fontWeight: '900',
    color: colors.primary,
  },
  empInfoCol: {
    flex: 1,
    gap: 2,
  },
  empName: {
    fontSize: 14.5,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  empPos: {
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
  statusActiveBg: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
  },
  statusInactiveBg: {
    backgroundColor: '#F1F5F9',
    borderColor: '#CBD5E1',
  },
  statusBadgeText: {
    fontSize: 10.5,
    fontWeight: '800',
  },
  statusActiveText: {
    color: '#15803D',
  },
  statusInactiveText: {
    color: '#475569',
  },
  contactMetaCol: {
    gap: 4,
    backgroundColor: colors.background,
    borderRadius: 10,
    padding: 10,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  metaText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '500',
    color: colors.textSecondary,
  },
  tenureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  tenureText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: colors.textMuted,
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
    gap: 10,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '900',
    color: colors.textPrimary,
  },
  modalSub: {
    fontSize: 12.5,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  detailBox: {
    backgroundColor: colors.background,
    borderRadius: 12,
    padding: 12,
    gap: 5,
  },
  detailLine: {
    fontSize: 12.5,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    marginTop: 4,
  },
  quickActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: colors.tealBadgeBg,
  },
  quickActionText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: colors.primary,
  },
  closeBtn: {
    paddingHorizontal: 15,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: colors.primary,
  },
  closeBtnText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  retryBtn: {
    marginTop: 8,
    alignSelf: 'flex-start',
    backgroundColor: colors.primary,
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  retryBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
}));
