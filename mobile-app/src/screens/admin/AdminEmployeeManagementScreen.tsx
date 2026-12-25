import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  RefreshControl,
  ScrollView,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  CheckCircleIcon,
  CloseIcon,
  EditIcon,
  PlusIcon,
  SearchIcon,
  TrashIcon,
  UsersIcon,
} from '../../components/common/AppIcons';
import { DatePickerModal } from '../../components/common/DatePickerModal';
import {
  getAdminReportingFieldOrder,
  getAdminReportingRules,
  getEligibleReportingCandidates,
  REPORTING_FIELD_LABELS,
  ReportingFieldKey,
} from '../../utils/reportingAuthorityRules';
import { formatRoleLabel as formatSystemRoleLabel } from '../../utils/roleRouting';
import {
  AdminManagedUserDetails,
  AdminManagedUserFormInput,
  AdminUserFullViewResponse,
  createAdminManagedUserApi,
  deleteAdminManagedUserApi,
  getAdminManagedUsersApi,
  getAdminReportingAuthoritiesApi,
  getAdminUserFullViewApi,
  updateAdminManagedUserApi,
} from '../../services/api/adminApi';
import {
  AdminManagedUser,
  AdminSystemRole,
} from '../../services/mockAdminService';
import { colors } from '../../theme/colors';
import { createThemedStyles } from '../../theme/themedStyles';

type ManagedUserRow = AdminManagedUser | AdminManagedUserDetails;

interface AdminEmployeeManagementScreenProps {
  initialRole?: string;
  initialPosition?: string;
  showManagerInDirectory?: boolean;
  excludeAdminAndManagerRoles?: boolean;
  onClearFilter?: () => void;
  onShowToast: (type: 'success' | 'error' | 'info', message: string) => void;
  getUsersFn?: () => Promise<ManagedUserRow[]>;
  getAuthoritiesFn?: () => Promise<
    { _id: string; name: string; role: string; position: string; department?: string; isActive?: boolean }[]
  >;
  getUserDetailsFn?: (userId: string) => Promise<AdminUserFullViewResponse>;
  createUserFn?: (payload: AdminManagedUserFormInput) => Promise<ManagedUserRow>;
  updateUserFn?: (userId: string, payload: AdminManagedUserFormInput) => Promise<ManagedUserRow>;
  deleteUserFn?: (userId: string) => Promise<void>;
}

const ADMIN_ROLE_OPTIONS: { value: AdminSystemRole; label: string }[] = [
  { value: 'admin', label: 'Admin' },
  { value: 'manager', label: 'Manager' },
  { value: 'hr', label: 'HR' },
  { value: 'team_lead', label: 'Team Lead' },
  { value: 'tech_lead', label: 'Tech Lead' },
  { value: 'employee', label: 'Employee' },
];

const DEPT_OPTIONS = ['Technical', 'Sales', 'HR'] as const;

const DEPARTMENT_POSITIONS: Record<string, string[]> = {
  Technical: [
    'Frontend Developer',
    'Backend Developer',
    'Full Stack Developer Intern',
    'Frontend Developer Intern',
    'UI-UX Developer Intern',
    'AI-Developer Intern',
    'SDE1',
    'SDE2',
    'UI-UX Developer',
    'Team Lead',
    'Tech Lead',
  ],
  Sales: ['BA', 'Sales Executive'],
  HR: ['HR'],
};

const ROLE_FIXED_POSITION: Partial<Record<AdminSystemRole, string>> = {
  admin: 'Admin',
  manager: 'Manager',
  hr: 'HR',
};

const formatRoleLabel = (role: string) => {
  const match = ADMIN_ROLE_OPTIONS.find(r => r.value === role);
  return match ? match.label : role;
};

const formatINR = (amount: number) =>
  `₹${Math.round(Number(amount) || 0).toLocaleString('en-IN')}`;

export const AdminEmployeeManagementScreen: React.FC<
  AdminEmployeeManagementScreenProps
> = ({
  initialRole = '',
  initialPosition = '',
  showManagerInDirectory = true,
  excludeAdminAndManagerRoles = false,
  onClearFilter,
  onShowToast,
  getUsersFn = getAdminManagedUsersApi,
  getAuthoritiesFn = getAdminReportingAuthoritiesApi,
  getUserDetailsFn = getAdminUserFullViewApi,
  createUserFn = createAdminManagedUserApi as unknown as (
    payload: AdminManagedUserFormInput,
  ) => Promise<ManagedUserRow>,
  updateUserFn = updateAdminManagedUserApi as unknown as (
    userId: string,
    payload: AdminManagedUserFormInput,
  ) => Promise<ManagedUserRow>,
  deleteUserFn = deleteAdminManagedUserApi,
}) => {
  const styles = getStyles();
  const availableRoleOptions = useMemo(
    () =>
      excludeAdminAndManagerRoles
        ? ADMIN_ROLE_OPTIONS.filter(
            r => r.value !== 'admin' && r.value !== 'manager',
          )
        : ADMIN_ROLE_OPTIONS,
    [excludeAdminAndManagerRoles],
  );
  const [users, setUsers] = useState<ManagedUserRow[]>([]);
  const [authorities, setAuthorities] = useState<
    { _id: string; name: string; role: string; position: string; department?: string; isActive?: boolean }[]
  >([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState('');

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState(initialRole || 'All');
  const [positionFilter, setPositionFilter] = useState(initialPosition || '');
  const [deptFilter, setDeptFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | 'active' | 'inactive'>('All');

  const [detailUser, setDetailUser] = useState<ManagedUserRow | null>(null);
  const [detailStats, setDetailStats] = useState<{
    attendanceCount: number;
    leavesCount: number;
    salariesCount: number;
  } | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ManagedUserRow | null>(null);
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    phone: '',
    address: '',
    role: 'employee' as AdminSystemRole,
    position: '',
    department: 'Technical',
    salaryPaymentStatus: 'Paid' as 'Paid' | 'Unpaid',
    salary: '',
    leaveAllowance: '12',
    dateOfBirth: '',
    pfEnabled: true,
    isActive: true,
    reportingManagerId: '',
    administrativeReportingId: '',
    technicalReportingId: '',
  });
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const reportingRules = useMemo(
    () =>
      getAdminReportingRules({
        department: form.department,
        position: ROLE_FIXED_POSITION[form.role] || form.position,
        role: form.role,
      }),
    [form.department, form.position, form.role],
  );

  const reportingFieldOrder = useMemo(
    () => getAdminReportingFieldOrder(ROLE_FIXED_POSITION[form.role] || form.position),
    [form.position, form.role],
  );

  const reportingFieldStateKey: Record<
    ReportingFieldKey,
    'reportingManagerId' | 'administrativeReportingId' | 'technicalReportingId'
  > = {
    reportingManager: 'reportingManagerId',
    administrativeReporting: 'administrativeReportingId',
    technicalReporting: 'technicalReportingId',
  };

  useEffect(() => {
    setRoleFilter(initialRole || 'All');
  }, [initialRole]);

  useEffect(() => {
    setPositionFilter(initialPosition || '');
  }, [initialPosition]);

  const loadData = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setLoadError('');
      try {
        const [uList, aList] = await Promise.all([
          getUsersFn(),
          getAuthoritiesFn(),
        ]);
        setUsers(uList);
        setAuthorities(aList);
      } catch (err: any) {
        const msg = err?.message || 'Failed to load directory';
        setLoadError(msg);
        onShowToast('error', msg);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [getAuthoritiesFn, getUsersFn, onShowToast],
  );

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users
      .filter(u => {
        if (!showManagerInDirectory && u.role === 'manager') return false;
        if (q) {
          const match =
            u.name.toLowerCase().includes(q) ||
            u.email.toLowerCase().includes(q) ||
            u.employeeId.toLowerCase().includes(q) ||
            u.position.toLowerCase().includes(q) ||
            u.phone.toLowerCase().includes(q);
          if (!match) return false;
        }
        if (roleFilter !== 'All' && u.role !== roleFilter) return false;
        if (
          positionFilter &&
          positionFilter !== 'All' &&
          u.position.toLowerCase() !== positionFilter.toLowerCase()
        ) {
          return false;
        }
        if (
          deptFilter &&
          deptFilter !== 'All' &&
          u.department.toLowerCase() !== deptFilter.toLowerCase()
        ) {
          return false;
        }
        if (statusFilter === 'active' && !u.isActive) return false;
        if (statusFilter === 'inactive' && u.isActive) return false;
        return true;
      })
      .sort((a, b) => {
        const idA = String(a.employeeId || '').trim();
        const idB = String(b.employeeId || '').trim();
        if (!idA && !idB) {
          return String(a.name || '').localeCompare(String(b.name || ''));
        }
        if (!idA) return 1;
        if (!idB) return -1;
        return idA.localeCompare(idB, undefined, {
          numeric: true,
          sensitivity: 'base',
        });
      });
  }, [users, search, roleFilter, positionFilter, deptFilter, statusFilter, showManagerInDirectory]);

  const positions = useMemo(
    () => [
      'All',
      ...Array.from(
        new Set(users.map(u => u.position).filter(Boolean)),
      ).sort(),
    ],
    [users],
  );

  const hasFilters = Boolean(
    search.trim() ||
      roleFilter !== 'All' ||
      positionFilter ||
      deptFilter ||
      statusFilter !== 'All',
  );

  const clearFilters = () => {
    setSearch('');
    setRoleFilter('All');
    setPositionFilter('');
    setDeptFilter('');
    setStatusFilter('All');
    onClearFilter?.();
  };

  const openDetails = async (user: ManagedUserRow) => {
    setDetailUser(user);
    setDetailStats(null);
    if (!getUserDetailsFn) return;
    setDetailLoading(true);
    try {
      const full = await getUserDetailsFn(user._id);
      if (full?.user) {
        setDetailUser(full.user);
        setDetailStats({
          attendanceCount: full.attendanceCount,
          leavesCount: full.leavesCount,
          salariesCount: full.salariesCount,
        });
      }
    } catch {
      // Keep directory summary visible if detailed view fails
    } finally {
      setDetailLoading(false);
    }
  };

  const openAdd = () => {
    setEditing(null);
    setForm({
      name: '',
      email: '',
      password: '',
      phone: '',
      address: '',
      role: 'employee',
      position: 'Frontend Developer',
      department: 'Technical',
      salaryPaymentStatus: 'Unpaid',
      salary: '',
      leaveAllowance: '12',
      dateOfBirth: '',
      pfEnabled: false,
      isActive: true,
      reportingManagerId: '',
      administrativeReportingId: '',
      technicalReportingId: '',
    });
    setFormError('');
    setFormOpen(true);
  };

  const openEdit = (u: ManagedUserRow) => {
    const detailed = u as AdminManagedUserDetails;
    const inferredPaymentStatus =
      detailed.salaryPaymentStatus ||
      (Number(u.salary) > 0 ? 'Paid' : 'Unpaid');
    setEditing(u);
    setForm({
      name: u.name,
      email: u.email,
      password: '',
      phone: u.phone,
      address: u.address,
      role: u.role,
      position: ROLE_FIXED_POSITION[u.role] || u.position,
      department:
        u.department ||
        (u.role === 'hr' ? 'HR' : u.role === 'manager' || u.role === 'admin' ? '' : 'Technical'),
      salaryPaymentStatus: inferredPaymentStatus,
      salary: u.salary ? String(u.salary) : '',
      leaveAllowance: String(detailed.leaveAllowance ?? 12),
      dateOfBirth: detailed.dateOfBirth || '',
      pfEnabled: u.pfEnabled,
      isActive: u.isActive,
      reportingManagerId: u.reportingManager?._id || '',
      administrativeReportingId: detailed.administrativeReporting?._id || '',
      technicalReportingId: u.technicalReporting?._id || '',
    });
    setFormError('');
    setFormOpen(true);
  };

  const handleSave = async () => {
    setFormError('');
    const resolvedPosition = ROLE_FIXED_POSITION[form.role] || form.position.trim();
    if (!form.name.trim() || !form.email.trim() || !resolvedPosition) {
      setFormError('Full name, email, and position are required.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      setFormError('Enter a valid email address.');
      return;
    }
    if (!form.phone.trim()) {
      setFormError('Mobile number is required.');
      return;
    }
    if (!editing && !form.password.trim()) {
      setFormError('Password is required for a new user.');
      return;
    }
    if (
      form.salaryPaymentStatus === 'Paid' &&
      (!form.salary.trim() || !Number.isFinite(Number(form.salary)) || Number(form.salary) < 0)
    ) {
      setFormError('Enter a valid Annual CTC when Salary Status is Paid.');
      return;
    }
    setSaving(true);
    try {
      const payload: AdminManagedUserFormInput = {
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password.trim() || undefined,
        phone: form.phone.trim(),
        address: form.address.trim(),
        role: form.role,
        position: resolvedPosition,
        department:
          form.role === 'admin' || form.role === 'manager' || form.role === 'hr'
            ? ''
            : form.department,
        salaryPaymentStatus: form.salaryPaymentStatus,
        salary: form.salaryPaymentStatus === 'Paid' ? Number(form.salary) || 0 : undefined,
        leaveAllowance: Number(form.leaveAllowance) || 0,
        dateOfBirth: form.dateOfBirth.trim() || undefined,
        pfEnabled: form.pfEnabled,
        isActive: form.isActive,
        reportingManagerId: form.reportingManagerId || undefined,
        administrativeReportingId: form.administrativeReportingId || undefined,
        technicalReportingId: form.technicalReportingId || undefined,
      };
      if (editing) {
        await updateUserFn(editing._id, payload);
        onShowToast('success', `${payload.name} updated`);
      } else {
        await createUserFn(payload);
        onShowToast('success', `${payload.name} created`);
      }
      setFormOpen(false);
      await loadData(true);
    } catch (err: any) {
      setFormError(err?.message || 'Unable to save user.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (u: ManagedUserRow) => {
    Alert.alert(
      'Delete User',
      `Remove ${u.name} (${formatRoleLabel(u.role)}) from directory?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteUserFn(u._id);
              if (detailUser?._id === u._id) setDetailUser(null);
              onShowToast('success', `${u.name} removed`);
              await loadData(true);
            } catch (err: any) {
              onShowToast('error', err?.message || 'Failed to remove user');
            }
          },
        },
      ],
    );
  };

  return (
    <View style={styles.container}>
      <ScrollView
keyboardShouldPersistTaps="handled"
keyboardDismissMode="on-drag"
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadData(true)}
            tintColor={colors.primary}
          />
        }
      >
        <View style={styles.topRow}>
          <Text style={styles.countText}>
            {filtered.length} of {users.length} users
          </Text>
          <TouchableOpacity
            onPress={openAdd}
            testID="admin-emp-add-btn"
            style={styles.addBtn}
          >
            <PlusIcon size={16} color="#FFFFFF" />
            <Text style={styles.addBtnText}>Add User</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.searchBox}>
          <SearchIcon size={16} color={colors.textMuted} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search name, email, ID or position..."
            placeholderTextColor={colors.textMuted}
            testID="admin-emp-search"
            style={styles.searchInput}
          />
          {search.length > 0 && (
            <TouchableOpacity onPress={() => setSearch('')}>
              <CloseIcon size={16} color={colors.textMuted} />
            </TouchableOpacity>
          )}
        </View>

        {/* Role filter */}
        <ScrollView
keyboardShouldPersistTaps="handled"
keyboardDismissMode="on-drag"
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          <TouchableOpacity
            onPress={() => setRoleFilter('All')}
            style={[styles.chip, roleFilter === 'All' && styles.chipActive]}
          >
            <Text
              style={[
                styles.chipText,
                roleFilter === 'All' && styles.chipTextActive,
              ]}
            >
              All Roles
            </Text>
          </TouchableOpacity>
          {availableRoleOptions.map(r => (
            <TouchableOpacity
              key={r.value}
              onPress={() => setRoleFilter(r.value)}
              style={[styles.chip, roleFilter === r.value && styles.chipActive]}
            >
              <Text
                style={[
                  styles.chipText,
                  roleFilter === r.value && styles.chipTextActive,
                ]}
              >
                {r.label}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Position & Dept */}
        <ScrollView
keyboardShouldPersistTaps="handled"
keyboardDismissMode="on-drag"
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {positions.map(pos => {
            const active =
              (pos === 'All' && !positionFilter) ||
              positionFilter.toLowerCase() === pos.toLowerCase();
            return (
              <TouchableOpacity
                key={pos}
                onPress={() => setPositionFilter(pos === 'All' ? '' : pos)}
                style={[styles.chip, active && styles.chipSecondary]}
              >
                <Text
                  style={[styles.chipText, active && styles.chipSecondaryText]}
                >
                  {pos === 'All' ? 'All Positions' : pos}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <View style={styles.inlineRow}>
          <View style={styles.statusGroup}>
            {(['All', 'active', 'inactive'] as const).map(st => (
              <TouchableOpacity
                key={st}
                onPress={() => setStatusFilter(st)}
                style={[styles.chip, statusFilter === st && styles.chipActive]}
              >
                <Text
                  style={[
                    styles.chipText,
                    statusFilter === st && styles.chipTextActive,
                  ]}
                >
                  {st === 'All' ? 'All Status' : st === 'active' ? 'Active' : 'Inactive'}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          {hasFilters && (
            <TouchableOpacity onPress={clearFilters} testID="admin-emp-clear">
              <Text style={styles.clearLink}>Clear Filters</Text>
            </TouchableOpacity>
          )}
        </View>

        {loading ? (
          <View style={styles.stateBox}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.stateText}>Loading directory...</Text>
          </View>
        ) : loadError && users.length === 0 ? (
          <View style={styles.stateBox} testID="admin-emp-error">
            <Text style={styles.errorText}>{loadError}</Text>
            <TouchableOpacity
              onPress={() => loadData()}
              testID="admin-emp-retry"
              style={styles.retryBtn}
            >
              <Text style={styles.retryBtnText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : filtered.length === 0 ? (
          <View style={styles.stateBox}>
            <UsersIcon size={32} color={colors.textMuted} />
            <Text style={styles.emptyTitle}>No users found</Text>
            <Text style={styles.stateText}>Adjust filters or add a new user.</Text>
          </View>
        ) : (
          filtered.map(u => (
            <TouchableOpacity
              key={u._id}
              activeOpacity={0.85}
              onPress={() => openDetails(u)}
              testID={`admin-emp-card-${u._id}`}
              style={styles.card}
            >
              <View style={styles.cardHeader}>
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>
                    {(u.name || 'U')
                      .split(' ')
                      .filter(Boolean)
                      .map(n => n[0])
                      .join('')
                      .slice(0, 2)
                      .toUpperCase()}
                  </Text>
                </View>
                <View style={styles.cardMain}>
                  <Text style={styles.cardTitle}>{u.name}</Text>
                  <Text style={styles.cardSub}>
                    {u.position || '—'} • {u.department || '—'}
                  </Text>
                  <Text style={styles.cardMeta}>
                    {u.employeeId || '—'} • {formatRoleLabel(u.role)}
                  </Text>
                </View>
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{formatRoleLabel(u.role)}</Text>
                </View>
              </View>

              <View style={styles.actionsRow}>
                <TouchableOpacity
                  onPress={() => openEdit(u)}
                  style={styles.editBtn}
                >
                  <EditIcon size={13} color={colors.primary} />
                  <Text style={styles.editBtnText}>Edit</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => handleDelete(u)}
                  style={styles.delBtn}
                >
                  <TrashIcon size={13} color={colors.dangerText} />
                  <Text style={styles.delBtnText}>Delete</Text>
                </TouchableOpacity>
              </View>
            </TouchableOpacity>
          ))
        )}
      </ScrollView>

      {/* Details Modal */}
      <Modal
        visible={Boolean(detailUser)}
        transparent
        animationType="fade"
        onRequestClose={() => setDetailUser(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>User Details</Text>
              <TouchableOpacity onPress={() => setDetailUser(null)}>
                <CloseIcon size={20} color={colors.textPrimary} />
              </TouchableOpacity>
            </View>
            {detailUser && (
              <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" style={styles.modalBody}>
                <Text style={styles.detailName}>{detailUser.name}</Text>
                <Text style={styles.detailSub}>
                  {detailUser.position || '—'} • {formatRoleLabel(detailUser.role)}
                </Text>
                {detailLoading && (
                  <ActivityIndicator
                    size="small"
                    color={colors.primary}
                    style={styles.detailLoader}
                  />
                )}
                {[
                  ['Employee ID', detailUser.employeeId || '—'],
                  ['Email', detailUser.email],
                  ['Phone', detailUser.phone || '—'],
                  ['Address', detailUser.address || '—'],
                  ['Department', detailUser.department || '—'],
                  [
                    'Salary Status',
                    (detailUser as AdminManagedUserDetails).salaryPaymentStatus ||
                      (detailUser.salary ? 'Paid' : 'Unpaid'),
                  ],
                  ['Annual CTC', detailUser.salary ? formatINR(detailUser.salary) : 'Unpaid'],
                  ['Leave Allowance', `${(detailUser as AdminManagedUserDetails).leaveAllowance ?? 12} days`],
                  ['PF Enabled', detailUser.pfEnabled ? 'Yes' : 'No'],
                  ['Status', detailUser.isActive ? 'Active' : 'Inactive'],
                  ['Reporting Manager', detailUser.reportingManager?.name || 'None'],
                  [
                    'Administrative Reporting',
                    (detailUser as AdminManagedUserDetails).administrativeReporting?.name || 'None',
                  ],
                  ['Technical Reporting', detailUser.technicalReporting?.name || 'None'],
                  ...(detailStats
                    ? [
                        ['Attendance Logs', String(detailStats.attendanceCount)],
                        ['Leave Requests', String(detailStats.leavesCount)],
                        ['Salary Records', String(detailStats.salariesCount)],
                      ]
                    : []),
                ].map(([k, v]) => (
                  <View key={k} style={styles.detailRow}>
                    <Text style={styles.detailLabel}>{k}</Text>
                    <Text style={styles.detailVal}>{v}</Text>
                  </View>
                ))}
                <View style={styles.modalPad} />
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>

      {/* Add/Edit Modal */}
      <Modal
        visible={formOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setFormOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {editing ? 'Edit User' : 'Add User'}
              </Text>
              <TouchableOpacity onPress={() => setFormOpen(false)}>
                <CloseIcon size={20} color={colors.textPrimary} />
              </TouchableOpacity>
            </View>
            <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" style={styles.modalBody}>
              {formError ? (
                <View style={styles.errorBox}>
                  <Text style={styles.errorText}>{formError}</Text>
                </View>
              ) : null}

              <Text style={styles.label}>Full Name *</Text>
              <TextInput
                value={form.name}
                onChangeText={val => setForm(p => ({ ...p, name: val }))}
                placeholder="Full Name"
                testID="admin-emp-input-name"
                style={styles.input}
              />
              <Text style={styles.label}>Email *</Text>
              <TextInput
                value={form.email}
                onChangeText={val => setForm(p => ({ ...p, email: val }))}
                placeholder="name@qirotech.com"
                autoCapitalize="none"
                keyboardType="email-address"
                testID="admin-emp-input-email"
                style={styles.input}
              />
              <Text style={styles.label}>Mobile Number *</Text>
              <TextInput
                value={form.phone}
                onChangeText={val => setForm(p => ({ ...p, phone: val }))}
                placeholder="+91 98XXXXXXXX"
                keyboardType="phone-pad"
                testID="admin-emp-input-phone"
                style={styles.input}
              />
              <Text style={styles.label}>
                {editing ? 'Password (leave blank to keep unchanged)' : 'Password *'}
              </Text>
              <TextInput
                value={form.password}
                onChangeText={val => setForm(p => ({ ...p, password: val }))}
                placeholder={editing ? 'Optional new password' : 'Set initial password'}
                secureTextEntry
                autoCapitalize="none"
                testID="admin-emp-input-password"
                style={styles.input}
              />
              <Text style={styles.label}>System Role</Text>
              <View style={styles.wrap}>
                {availableRoleOptions.map(r => (
                  <TouchableOpacity
                    key={r.value}
                    onPress={() =>
                      setForm(p => {
                        const fixedPos = ROLE_FIXED_POSITION[r.value];
                        const nextDept = fixedPos
                          ? ''
                          : p.department || 'Technical';
                        const validDeptPositions =
                          DEPARTMENT_POSITIONS[nextDept] || [];
                        const nextPos =
                          fixedPos ||
                          (validDeptPositions.includes(p.position)
                            ? p.position
                            : validDeptPositions[0] || '');
                        return {
                          ...p,
                          role: r.value,
                          department: nextDept,
                          position: nextPos,
                          reportingManagerId: '',
                          administrativeReportingId: '',
                          technicalReportingId: '',
                        };
                      })
                    }
                    style={[styles.chip, form.role === r.value && styles.chipActive]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        form.role === r.value && styles.chipTextActive,
                      ]}
                    >
                      {r.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              {!ROLE_FIXED_POSITION[form.role] && (
                <>
                  <Text style={styles.label}>Department *</Text>
                  <View style={styles.wrap}>
                    {DEPT_OPTIONS.map(d => (
                      <TouchableOpacity
                        key={d}
                        onPress={() =>
                          setForm(p => {
                            const deptPositions = DEPARTMENT_POSITIONS[d] || [];
                            const nextPos = deptPositions.includes(p.position)
                              ? p.position
                              : deptPositions[0] || '';
                            return {
                              ...p,
                              department: d,
                              position: nextPos,
                              reportingManagerId: '',
                              administrativeReportingId: '',
                              technicalReportingId: '',
                            };
                          })
                        }
                        style={[styles.chip, form.department === d && styles.chipActive]}
                      >
                        <Text
                          style={[
                            styles.chipText,
                            form.department === d && styles.chipTextActive,
                          ]}
                        >
                          {d}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </>
              )}
              <Text style={styles.label}>Position *</Text>
              {!ROLE_FIXED_POSITION[form.role] &&
                (DEPARTMENT_POSITIONS[form.department]?.length ?? 0) > 0 && (
                  <View style={styles.wrap}>
                    {DEPARTMENT_POSITIONS[form.department].map(pos => (
                      <TouchableOpacity
                        key={pos}
                        onPress={() =>
                          setForm(p => ({
                            ...p,
                            position: pos,
                            reportingManagerId: '',
                            administrativeReportingId: '',
                            technicalReportingId: '',
                          }))
                        }
                        style={[
                          styles.chip,
                          form.position === pos && styles.chipActive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.chipText,
                            form.position === pos && styles.chipTextActive,
                          ]}
                        >
                          {pos}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                )}
              <TextInput
                value={form.position}
                onChangeText={val =>
                  setForm(p => ({
                    ...p,
                    position: val,
                    reportingManagerId: '',
                    administrativeReportingId: '',
                    technicalReportingId: '',
                  }))
                }
                editable={!ROLE_FIXED_POSITION[form.role]}
                placeholder="Position"
                testID="admin-emp-input-position"
                style={styles.input}
              />
              <Text style={styles.label}>Salary Payment Status</Text>
              <View style={styles.wrap}>
                {(['Paid', 'Unpaid'] as const).map(st => (
                  <TouchableOpacity
                    key={st}
                    onPress={() =>
                      setForm(p => ({
                        ...p,
                        salaryPaymentStatus: st,
                        salary: st === 'Unpaid' ? '' : p.salary,
                      }))
                    }
                    style={[
                      styles.chip,
                      form.salaryPaymentStatus === st && styles.chipActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        form.salaryPaymentStatus === st && styles.chipTextActive,
                      ]}
                    >
                      {st}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              {form.salaryPaymentStatus === 'Paid' && (
                <>
                  <Text style={styles.label}>Annual CTC (INR) *</Text>
                  <TextInput
                    value={form.salary}
                    onChangeText={val =>
                      setForm(p => ({ ...p, salary: val.replace(/[^0-9]/g, '') }))
                    }
                    keyboardType="numeric"
                    placeholder="e.g. 600000"
                    testID="admin-emp-input-salary"
                    style={styles.input}
                  />
                </>
              )}
              <Text style={styles.label}>Leave Allowance (Days)</Text>
              <TextInput
                value={form.leaveAllowance}
                onChangeText={val =>
                  setForm(p => ({ ...p, leaveAllowance: val.replace(/[^0-9]/g, '') }))
                }
                keyboardType="numeric"
                style={styles.input}
              />
              <Text style={styles.label}>Date of Birth (DD/MM/YYYY)</Text>
              <DatePickerModal
                value={form.dateOfBirth}
                onChange={val => setForm(p => ({ ...p, dateOfBirth: val }))}
                placeholder="Select Date of Birth"
              />
              <Text style={styles.label}>Address</Text>
              <TextInput
                value={form.address}
                onChangeText={val => setForm(p => ({ ...p, address: val }))}
                placeholder="City / Address"
                style={styles.input}
              />
              {reportingRules &&
                reportingFieldOrder
                  .filter(field => Boolean(reportingRules[field]))
                  .map(field => {
                    const stateKey = reportingFieldStateKey[field];
                    const selectedId = form[stateKey];
                    const { candidates, emptyMessage } =
                      getEligibleReportingCandidates(
                        authorities,
                        field,
                        {
                          department: form.department,
                          position: ROLE_FIXED_POSITION[form.role] || form.position,
                          role: form.role,
                        },
                        editing?._id,
                      );

                    return (
                      <View key={field} testID={`admin-emp-reporting-${field}`}>
                        <Text style={styles.label}>
                          {REPORTING_FIELD_LABELS[field]}
                        </Text>
                        {candidates.length === 0 ? (
                          <Text
                            style={styles.emptyAuthorityText}
                            testID={`admin-emp-reporting-empty-${field}`}
                          >
                            {emptyMessage}
                          </Text>
                        ) : (
                          <View style={styles.wrap}>
                            {candidates.map(a => (
                              <TouchableOpacity
                                key={`${field}-${a._id}`}
                                onPress={() =>
                                  setForm(p => ({
                                    ...p,
                                    [stateKey]:
                                      selectedId === a._id ? '' : a._id,
                                  }))
                                }
                                testID={`admin-emp-reporting-opt-${field}-${a._id}`}
                                style={[
                                  styles.chip,
                                  selectedId === a._id && styles.chipActive,
                                ]}
                              >
                                <Text
                                  style={[
                                    styles.chipText,
                                    selectedId === a._id &&
                                      styles.chipTextActive,
                                  ]}
                                >
                                  {a.name} — {formatSystemRoleLabel(a.role)}
                                </Text>
                              </TouchableOpacity>
                            ))}
                          </View>
                        )}
                      </View>
                    );
                  })}
              <View style={styles.switchRow}>
                <Text style={styles.switchLabel}>PF Enabled</Text>
                <Switch
                  value={form.pfEnabled}
                  onValueChange={val => setForm(p => ({ ...p, pfEnabled: val }))}
                  trackColor={{ false: colors.border, true: colors.primary }}
                />
              </View>
              <View style={styles.switchRow}>
                <Text style={styles.switchLabel}>Active Account</Text>
                <Switch
                  value={form.isActive}
                  onValueChange={val => setForm(p => ({ ...p, isActive: val }))}
                  trackColor={{ false: colors.border, true: colors.primary }}
                />
              </View>
              <TouchableOpacity
                onPress={handleSave}
                disabled={saving}
                style={styles.saveBtn}
              >
                {saving ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <CheckCircleIcon size={16} color="#FFFFFF" />
                    <Text style={styles.saveBtnText}>
                      {editing ? 'Save Changes' : 'Create User'}
                    </Text>
                  </>
                )}
              </TouchableOpacity>
              <View style={styles.modalPad} />
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const getStyles = createThemedStyles(() => ({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: 14, paddingBottom: 28, gap: 10 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  countText: { fontSize: 13, fontWeight: '800', color: colors.textSecondary },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.primary,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 11,
  },
  addBtnText: { fontSize: 12.5, fontWeight: '800', color: '#FFFFFF' },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 44,
  },
  searchInput: { flex: 1, fontSize: 13.5, color: colors.textPrimary },
  filterRow: { gap: 6, paddingVertical: 2 },
  inlineRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
  statusGroup: { flexDirection: 'row', gap: 6 },
  clearLink: { fontSize: 12, fontWeight: '800', color: colors.primary },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 99,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipSecondary: { backgroundColor: colors.tealBadgeBg, borderColor: colors.tealBadgeBorder },
  chipText: { fontSize: 11.5, fontWeight: '700', color: colors.textSecondary },
  chipTextActive: { color: '#FFFFFF' },
  chipSecondaryText: { color: colors.primary },
  stateBox: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 28,
    alignItems: 'center',
    gap: 8,
  },
  emptyTitle: { fontSize: 15, fontWeight: '800', color: colors.textPrimary },
  stateText: { fontSize: 13, color: colors.textSecondary },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 13,
    gap: 9,
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.tealBadgeBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 13, fontWeight: '900', color: colors.primary },
  cardMain: { flex: 1 },
  cardTitle: { fontSize: 14.5, fontWeight: '800', color: colors.textPrimary },
  cardSub: { fontSize: 12, color: colors.textSecondary },
  cardMeta: { fontSize: 11, color: colors.textMuted },
  badge: { backgroundColor: colors.tealBadgeBg, paddingHorizontal: 9, paddingVertical: 3, borderRadius: 99 },
  badgeText: { fontSize: 10.5, fontWeight: '800', color: colors.primary },
  actionsRow: { flexDirection: 'row', gap: 8 },
  editBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: colors.tealBadgeBg,
    borderRadius: 10,
    paddingVertical: 8,
  },
  editBtnText: { fontSize: 12, fontWeight: '800', color: colors.primary },
  delBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: colors.dangerBg,
    borderRadius: 10,
    paddingVertical: 8,
  },
  delBtnText: { fontSize: 12, fontWeight: '800', color: colors.dangerText },
  modalBackdrop: { flex: 1, backgroundColor: colors.backdrop, justifyContent: 'center', padding: 16 },
  modalCard: { backgroundColor: colors.surface, borderRadius: 20, maxHeight: '88%', overflow: 'hidden' },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  modalTitle: { fontSize: 16.5, fontWeight: '900', color: colors.textPrimary },
  modalBody: { paddingHorizontal: 18, paddingTop: 12 },
  detailName: { fontSize: 17, fontWeight: '900', color: colors.textPrimary },
  detailSub: { fontSize: 12.5, color: colors.textSecondary, marginBottom: 10 },
  detailRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.background },
  detailLabel: { fontSize: 12.5, fontWeight: '700', color: colors.textSecondary },
  detailVal: { fontSize: 12.5, fontWeight: '800', color: colors.textPrimary },
  errorBox: { backgroundColor: colors.dangerBg, borderRadius: 10, padding: 9, marginBottom: 6 },
  errorText: { fontSize: 12, fontWeight: '700', color: colors.dangerText, textAlign: 'center' },
  retryBtn: {
    marginTop: 6,
    backgroundColor: colors.primary,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 10,
  },
  retryBtnText: { fontSize: 12.5, fontWeight: '800', color: '#FFFFFF' },
  detailLoader: { marginVertical: 6 },
  emptyAuthorityText: {
    fontSize: 12,
    fontStyle: 'italic',
    color: colors.textMuted,
    paddingVertical: 6,
  },
  label: { fontSize: 12, fontWeight: '800', color: colors.textSecondary, marginTop: 9, marginBottom: 4 },
  input: {
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 11,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13.5,
    color: colors.textPrimary,
  },
  switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 9 },
  switchLabel: { fontSize: 13, fontWeight: '700', color: colors.textPrimary },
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
  modalPad: { height: 22 },
}));
