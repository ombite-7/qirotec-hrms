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
import {
  createHRManagedUserApi,
  deleteHRManagedUserApi,
  getHRManagedUsersApi,
  getHRReportingAuthoritiesApi,
  updateHRManagedUserApi,
} from '../../services/api/hrApi';
import { HRManagedUser } from '../../services/mockHRService';
import { colors } from '../../theme/colors';
import { createThemedStyles } from '../../theme/themedStyles';

interface HREmployeeManagementScreenProps {
  initialDepartment?: string;
  initialPosition?: string;
  onClearFilter?: () => void;
  onShowToast: (type: 'success' | 'error' | 'info', message: string) => void;
}

const ROLE_OPTIONS: { value: HRManagedUser['role']; label: string }[] = [
  { value: 'employee', label: 'Employee' },
  { value: 'team_lead', label: 'Team Lead' },
  { value: 'tech_lead', label: 'Tech Lead' },
  { value: 'hr', label: 'HR' },
];

const DEPT_OPTIONS = ['Technical', 'Sales', 'HR', 'Operations'];

const formatRoleLabel = (role: string) => {
  switch (role) {
    case 'team_lead':
      return 'Team Lead';
    case 'tech_lead':
      return 'Tech Lead';
    case 'hr':
      return 'HR';
    default:
      return 'Employee';
  }
};

const formatINR = (amount: number) =>
  `₹${Math.round(Number(amount) || 0).toLocaleString('en-IN')}`;

interface FormState {
  name: string;
  email: string;
  phone: string;
  address: string;
  role: HRManagedUser['role'];
  position: string;
  department: string;
  salary: string;
  pfEnabled: boolean;
  isActive: boolean;
  reportingManagerId: string;
  technicalReportingId: string;
}

const EMPTY_FORM: FormState = {
  name: '',
  email: '',
  phone: '',
  address: '',
  role: 'employee',
  position: '',
  department: 'Technical',
  salary: '',
  pfEnabled: true,
  isActive: true,
  reportingManagerId: '',
  technicalReportingId: '',
};

export const HREmployeeManagementScreen: React.FC<
  HREmployeeManagementScreenProps
> = ({ initialDepartment = '', initialPosition = '', onClearFilter, onShowToast }) => {
  const styles = getStyles();
  const [users, setUsers] = useState<HRManagedUser[]>([]);
  const [authorities, setAuthorities] = useState<
    { _id: string; name: string; role: string; position: string }[]
  >([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState('');

  const [search, setSearch] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState(initialDepartment);
  const [positionFilter, setPositionFilter] = useState(initialPosition);
  const [roleFilter, setRoleFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState<'All' | 'active' | 'inactive'>('All');

  const [detailUser, setDetailUser] = useState<HRManagedUser | null>(null);
  const [formVisible, setFormVisible] = useState(false);
  const [editingUser, setEditingUser] = useState<HRManagedUser | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDepartmentFilter(initialDepartment);
  }, [initialDepartment]);

  useEffect(() => {
    setPositionFilter(initialPosition);
  }, [initialPosition]);

  const loadData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setLoadError('');
    try {
      const [userList, authList] = await Promise.all([
        getHRManagedUsersApi(),
        getHRReportingAuthoritiesApi(),
      ]);
      setUsers(userList);
      setAuthorities(authList);
    } catch (err: any) {
      const msg = err?.message || 'Failed to load employees';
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

  const positions = useMemo(() => {
    const unique = Array.from(new Set(users.map(u => u.position).filter(Boolean)));
    return ['All', ...unique.sort()];
  }, [users]);

  const departments = useMemo(() => {
    const unique = Array.from(new Set(users.map(u => u.department).filter(Boolean)));
    return ['All', ...unique.sort()];
  }, [users]);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter(u => {
      if (q) {
        const match =
          u.name.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          u.employeeId.toLowerCase().includes(q) ||
          u.position.toLowerCase().includes(q);
        if (!match) return false;
      }
      if (
        departmentFilter &&
        departmentFilter !== 'All' &&
        u.department.toLowerCase() !== departmentFilter.toLowerCase()
      ) {
        return false;
      }
      if (
        positionFilter &&
        positionFilter !== 'All' &&
        u.position.toLowerCase() !== positionFilter.toLowerCase()
      ) {
        return false;
      }
      if (roleFilter !== 'All' && u.role !== roleFilter) return false;
      if (statusFilter === 'active' && !u.isActive) return false;
      if (statusFilter === 'inactive' && u.isActive) return false;
      return true;
    }).sort((a, b) => {
      const idA = String(a.employeeId || '').trim();
      const idB = String(b.employeeId || '').trim();
      if (!idA && !idB) return String(a.name || '').localeCompare(String(b.name || ''));
      if (!idA) return 1;
      if (!idB) return -1;
      return idA.localeCompare(idB, undefined, { numeric: true, sensitivity: 'base' });
    });
  }, [users, search, departmentFilter, positionFilter, roleFilter, statusFilter]);

  const hasActiveFilters = Boolean(
    search.trim() ||
      (departmentFilter && departmentFilter !== 'All') ||
      (positionFilter && positionFilter !== 'All') ||
      roleFilter !== 'All' ||
      statusFilter !== 'All',
  );

  const handleClearFilters = () => {
    setSearch('');
    setDepartmentFilter('');
    setPositionFilter('');
    setRoleFilter('All');
    setStatusFilter('All');
    onClearFilter?.();
  };

  const openAddModal = () => {
    setEditingUser(null);
    setForm(EMPTY_FORM);
    setFormError('');
    setFormVisible(true);
  };

  const openEditModal = (u: HRManagedUser) => {
    setEditingUser(u);
    setForm({
      name: u.name,
      email: u.email,
      phone: u.phone || '',
      address: u.address || '',
      role: u.role,
      position: u.position || '',
      department: u.department || 'Technical',
      salary: String(u.salary || ''),
      pfEnabled: u.pfEnabled,
      isActive: u.isActive,
      reportingManagerId: u.reportingManager?._id || '',
      technicalReportingId: u.technicalReporting?._id || '',
    });
    setFormError('');
    setFormVisible(true);
  };

  const handleSave = async () => {
    setFormError('');
    if (!form.name.trim() || !form.email.trim()) {
      setFormError('Full name and email address are required.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      setFormError('Enter a valid email address.');
      return;
    }
    if (!form.position.trim()) {
      setFormError('Position / designation is required.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        address: form.address.trim(),
        role: form.role,
        position: form.position.trim(),
        department: form.department.trim() || 'Technical',
        salary: Number(form.salary) || 0,
        pfEnabled: form.pfEnabled,
        isActive: form.isActive,
        reportingManager: form.reportingManagerId || undefined,
        technicalReporting: form.technicalReportingId || undefined,
      };
      if (editingUser) {
        await updateHRManagedUserApi(editingUser._id, payload);
        onShowToast('success', `${payload.name} updated successfully`);
      } else {
        await createHRManagedUserApi(payload);
        onShowToast('success', `${payload.name} added successfully`);
      }
      setFormVisible(false);
      await loadData(true);
    } catch (err: any) {
      setFormError(err?.message || 'Unable to save employee.');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = (u: HRManagedUser) => {
    Alert.alert(
      'Delete Employee',
      `Are you sure you want to remove ${u.name} (${u.employeeId})?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteHRManagedUserApi(u._id);
              if (detailUser?._id === u._id) setDetailUser(null);
              onShowToast('success', `${u.name} removed`);
              await loadData(true);
            } catch (err: any) {
              onShowToast('error', err?.message || 'Failed to delete employee');
            }
          },
        },
      ],
    );
  };

  const activeCount = users.filter(u => u.isActive).length;
  const inactiveCount = users.length - activeCount;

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
        {/* Top action & stats */}
        <View style={styles.topRow}>
          <View style={styles.kpiStrip}>
            <View style={styles.kpiChip}>
              <Text style={styles.kpiValue}>{users.length}</Text>
              <Text style={styles.kpiLabel}>Total</Text>
            </View>
            <View style={[styles.kpiChip, styles.kpiGreen]}>
              <Text style={[styles.kpiValue, styles.kpiGreenText]}>
                {activeCount}
              </Text>
              <Text style={[styles.kpiLabel, styles.kpiGreenText]}>Active</Text>
            </View>
            <View style={[styles.kpiChip, styles.kpiAmber]}>
              <Text style={[styles.kpiValue, styles.kpiAmberText]}>
                {inactiveCount}
              </Text>
              <Text style={[styles.kpiLabel, styles.kpiAmberText]}>Inactive</Text>
            </View>
          </View>

          <TouchableOpacity
            onPress={openAddModal}
            activeOpacity={0.85}
            testID="hr-add-employee-btn"
            style={styles.addBtn}
          >
            <PlusIcon size={16} color="#FFFFFF" />
            <Text style={styles.addBtnText}>Add Employee</Text>
          </TouchableOpacity>
        </View>

        {/* Search */}
        <View style={styles.searchBox}>
          <SearchIcon size={16} color={colors.textMuted} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search name, email, ID or position..."
            placeholderTextColor={colors.textMuted}
            testID="hr-employee-search"
            style={styles.searchInput}
          />
          {search.length > 0 && (
            <TouchableOpacity onPress={() => setSearch('')}>
              <CloseIcon size={16} color={colors.textMuted} />
            </TouchableOpacity>
          )}
        </View>

        {/* Department filter */}
        <Text style={styles.filterGroupLabel}>Department</Text>
        <ScrollView
keyboardShouldPersistTaps="handled"
keyboardDismissMode="on-drag"
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {departments.map(dept => {
            const active =
              (dept === 'All' && (!departmentFilter || departmentFilter === 'All')) ||
              departmentFilter.toLowerCase() === dept.toLowerCase();
            return (
              <TouchableOpacity
                key={dept}
                onPress={() => setDepartmentFilter(dept === 'All' ? '' : dept)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {dept}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Role & Status filters */}
        <View style={styles.inlineFilterHeader}>
          <Text style={styles.filterGroupLabel}>Role & Status</Text>
          {hasActiveFilters && (
            <TouchableOpacity
              onPress={handleClearFilters}
              testID="hr-employee-clear-filters"
            >
              <Text style={styles.clearLink}>Clear Filters</Text>
            </TouchableOpacity>
          )}
        </View>
        <ScrollView
keyboardShouldPersistTaps="handled"
keyboardDismissMode="on-drag"
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {(['All', 'employee', 'team_lead', 'tech_lead', 'hr'] as const).map(
            role => {
              const active = roleFilter === role;
              return (
                <TouchableOpacity
                  key={role}
                  onPress={() => setRoleFilter(role)}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>
                    {role === 'All' ? 'All Roles' : formatRoleLabel(role)}
                  </Text>
                </TouchableOpacity>
              );
            },
          )}
          {(['active', 'inactive'] as const).map(st => {
            const active = statusFilter === st;
            return (
              <TouchableOpacity
                key={st}
                onPress={() => setStatusFilter(active ? 'All' : st)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {st === 'active' ? 'Active Only' : 'Inactive Only'}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Position filter */}
        <ScrollView
keyboardShouldPersistTaps="handled"
keyboardDismissMode="on-drag"
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {positions.map(pos => {
            const active =
              (pos === 'All' && (!positionFilter || positionFilter === 'All')) ||
              positionFilter.toLowerCase() === pos.toLowerCase();
            return (
              <TouchableOpacity
                key={pos}
                onPress={() => setPositionFilter(pos === 'All' ? '' : pos)}
                style={[styles.chip, active && styles.chipActiveSecondary]}
              >
                <Text
                  style={[
                    styles.chipText,
                    active && styles.chipTextActiveSecondary,
                  ]}
                >
                  {pos === 'All' ? 'All Positions' : pos}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* List */}
        {loading ? (
          <View style={styles.stateBox}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.stateText}>Loading employees...</Text>
          </View>
        ) : loadError ? (
          <View style={styles.stateBox}>
            <Text style={styles.emptyTitle}>Unable to Load Employees</Text>
            <Text style={styles.stateText}>{loadError}</Text>
            <TouchableOpacity
              onPress={() => loadData(false)}
              style={[styles.primaryModalBtn, styles.retryBtn]}
            >
              <Text style={styles.primaryModalBtnText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : filteredUsers.length === 0 ? (
          <View style={styles.stateBox}>
            <UsersIcon size={32} color={colors.textMuted} />
            <Text style={styles.emptyTitle}>No employees found</Text>
            <Text style={styles.stateText}>
              Try adjusting your search or filter selections.
            </Text>
          </View>
        ) : (
          filteredUsers.map(user => (
            <TouchableOpacity
              key={user._id}
              activeOpacity={0.85}
              onPress={() => setDetailUser(user)}
              testID={`hr-emp-card-${user._id}`}
              style={styles.card}
            >
              <View style={styles.cardHeader}>
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>
                    {user.name
                      .split(' ')
                      .map(n => n[0])
                      .join('')
                      .slice(0, 2)
                      .toUpperCase()}
                  </Text>
                </View>
                <View style={styles.cardMain}>
                  <Text style={styles.cardTitle}>{user.name}</Text>
                  <Text style={styles.cardSub}>
                    {user.position} • {user.department}
                  </Text>
                  <Text style={styles.cardMeta}>
                    {user.employeeId} • {formatRoleLabel(user.role)}
                  </Text>
                </View>
                <View
                  style={[
                    styles.statusBadge,
                    user.isActive ? styles.badgeGreen : styles.badgeAmber,
                  ]}
                >
                  <Text
                    style={[
                      styles.statusBadgeText,
                      user.isActive ? styles.textGreen : styles.textAmber,
                    ]}
                  >
                    {user.isActive ? 'Active' : 'Inactive'}
                  </Text>
                </View>
              </View>

              <View style={styles.authorityRow}>
                <Text style={styles.authorityText} numberOfLines={1}>
                  Reporting: {user.reportingManager?.name || 'Not assigned'}
                </Text>
                <Text style={styles.salaryText}>
                  {user.salary > 0 ? `${formatINR(user.salary)}/yr` : 'Unpaid'}
                </Text>
              </View>

              <View style={styles.cardActions}>
                <TouchableOpacity
                  onPress={() => openEditModal(user)}
                  testID={`hr-emp-edit-${user._id}`}
                  style={styles.actionBtn}
                >
                  <EditIcon size={14} color={colors.primary} />
                  <Text style={styles.actionBtnText}>Edit</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => handleConfirmDelete(user)}
                  testID={`hr-emp-delete-${user._id}`}
                  style={[styles.actionBtn, styles.deleteBtn]}
                >
                  <TrashIcon size={14} color={colors.dangerText} />
                  <Text style={[styles.actionBtnText, styles.deleteBtnText]}>
                    Delete
                  </Text>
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
              <Text style={styles.modalTitle}>Employee Details</Text>
              <TouchableOpacity onPress={() => setDetailUser(null)}>
                <CloseIcon size={20} color={colors.textPrimary} />
              </TouchableOpacity>
            </View>
            {detailUser && (
              <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" style={styles.modalBody}>
                <Text style={styles.detailName}>{detailUser.name}</Text>
                <Text style={styles.detailRole}>
                  {detailUser.position} • {formatRoleLabel(detailUser.role)}
                </Text>

                {[
                  ['Employee ID', detailUser.employeeId],
                  ['Email', detailUser.email],
                  ['Phone', detailUser.phone || '—'],
                  ['Address', detailUser.address || '—'],
                  ['Department', detailUser.department],
                  ['Date of Joining', detailUser.dateOfJoining || '—'],
                  ['Status', detailUser.isActive ? 'Active' : 'Inactive'],
                  [
                    'Annual CTC',
                    detailUser.salary > 0
                      ? formatINR(detailUser.salary)
                      : 'Unpaid',
                  ],
                  ['PF Enabled', detailUser.pfEnabled ? 'Yes' : 'No'],
                  [
                    'Reporting Manager',
                    detailUser.reportingManager?.name || 'Not assigned',
                  ],
                  [
                    'Technical Reporting',
                    detailUser.technicalReporting?.name || 'Not assigned',
                  ],
                  [
                    'Admin Reporting',
                    detailUser.administrativeReporting?.name || 'Not assigned',
                  ],
                ].map(([label, val]) => (
                  <View key={label} style={styles.detailRow}>
                    <Text style={styles.detailLabel}>{label}</Text>
                    <Text style={styles.detailVal}>{val}</Text>
                  </View>
                ))}

                <View style={styles.detailFooter}>
                  <TouchableOpacity
                    onPress={() => {
                      const target = detailUser;
                      setDetailUser(null);
                      openEditModal(target);
                    }}
                    style={styles.primaryModalBtn}
                  >
                    <Text style={styles.primaryModalBtnText}>Edit Employee</Text>
                  </TouchableOpacity>
                </View>
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>

      {/* Add / Edit Modal */}
      <Modal
        visible={formVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setFormVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {editingUser ? 'Edit Employee' : 'Add Employee'}
              </Text>
              <TouchableOpacity onPress={() => setFormVisible(false)}>
                <CloseIcon size={20} color={colors.textPrimary} />
              </TouchableOpacity>
            </View>
            <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" style={styles.modalBody}>
              {formError ? (
                <View style={styles.errorBox}>
                  <Text style={styles.errorText}>{formError}</Text>
                </View>
              ) : null}

              <Text style={styles.inputLabel}>Full Name *</Text>
              <TextInput
                value={form.name}
                onChangeText={val => setForm(prev => ({ ...prev, name: val }))}
                placeholder="Enter full name"
                placeholderTextColor={colors.textMuted}
                testID="hr-emp-form-name"
                style={styles.input}
              />

              <Text style={styles.inputLabel}>Email Address *</Text>
              <TextInput
                value={form.email}
                onChangeText={val => setForm(prev => ({ ...prev, email: val }))}
                placeholder="name@qirotech.com"
                placeholderTextColor={colors.textMuted}
                keyboardType="email-address"
                autoCapitalize="none"
                testID="hr-emp-form-email"
                style={styles.input}
              />

              <Text style={styles.inputLabel}>Phone</Text>
              <TextInput
                value={form.phone}
                onChangeText={val => setForm(prev => ({ ...prev, phone: val }))}
                placeholder="+91 98XXXXXXXX"
                placeholderTextColor={colors.textMuted}
                keyboardType="phone-pad"
                style={styles.input}
              />

              <Text style={styles.inputLabel}>Address</Text>
              <TextInput
                value={form.address}
                onChangeText={val => setForm(prev => ({ ...prev, address: val }))}
                placeholder="City, Area"
                placeholderTextColor={colors.textMuted}
                style={styles.input}
              />

              <Text style={styles.inputLabel}>Position *</Text>
              <TextInput
                value={form.position}
                onChangeText={val =>
                  setForm(prev => ({ ...prev, position: val }))
                }
                placeholder="e.g. React Native Developer"
                placeholderTextColor={colors.textMuted}
                testID="hr-emp-form-position"
                style={styles.input}
              />

              <Text style={styles.inputLabel}>Role</Text>
              <View style={styles.optionWrap}>
                {ROLE_OPTIONS.map(opt => {
                  const selected = form.role === opt.value;
                  return (
                    <TouchableOpacity
                      key={opt.value}
                      onPress={() =>
                        setForm(prev => ({ ...prev, role: opt.value }))
                      }
                      style={[styles.chip, selected && styles.chipActive]}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          selected && styles.chipTextActive,
                        ]}
                      >
                        {opt.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={styles.inputLabel}>Department</Text>
              <View style={styles.optionWrap}>
                {DEPT_OPTIONS.map(dept => {
                  const selected = form.department === dept;
                  return (
                    <TouchableOpacity
                      key={dept}
                      onPress={() =>
                        setForm(prev => ({ ...prev, department: dept }))
                      }
                      style={[styles.chip, selected && styles.chipActive]}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          selected && styles.chipTextActive,
                        ]}
                      >
                        {dept}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={styles.inputLabel}>Annual CTC (INR)</Text>
              <TextInput
                value={form.salary}
                onChangeText={val =>
                  setForm(prev => ({
                    ...prev,
                    salary: val.replace(/[^0-9]/g, ''),
                  }))
                }
                placeholder="e.g. 600000"
                placeholderTextColor={colors.textMuted}
                keyboardType="numeric"
                style={styles.input}
              />

              <Text style={styles.inputLabel}>Reporting Manager</Text>
              <ScrollView
keyboardShouldPersistTaps="handled"
keyboardDismissMode="on-drag"
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.filterRow}
              >
                <TouchableOpacity
                  onPress={() =>
                    setForm(prev => ({ ...prev, reportingManagerId: '' }))
                  }
                  style={[
                    styles.chip,
                    !form.reportingManagerId && styles.chipActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.chipText,
                      !form.reportingManagerId && styles.chipTextActive,
                    ]}
                  >
                    None
                  </Text>
                </TouchableOpacity>
                {authorities.map(auth => {
                  const selected = form.reportingManagerId === auth._id;
                  return (
                    <TouchableOpacity
                      key={`rm-${auth._id}`}
                      onPress={() =>
                        setForm(prev => ({
                          ...prev,
                          reportingManagerId: auth._id,
                        }))
                      }
                      style={[styles.chip, selected && styles.chipActive]}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          selected && styles.chipTextActive,
                        ]}
                      >
                        {auth.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              <Text style={styles.inputLabel}>Technical Reporting</Text>
              <ScrollView
keyboardShouldPersistTaps="handled"
keyboardDismissMode="on-drag"
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.filterRow}
              >
                <TouchableOpacity
                  onPress={() =>
                    setForm(prev => ({ ...prev, technicalReportingId: '' }))
                  }
                  style={[
                    styles.chip,
                    !form.technicalReportingId && styles.chipActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.chipText,
                      !form.technicalReportingId && styles.chipTextActive,
                    ]}
                  >
                    None
                  </Text>
                </TouchableOpacity>
                {authorities.map(auth => {
                  const selected = form.technicalReportingId === auth._id;
                  return (
                    <TouchableOpacity
                      key={`tr-${auth._id}`}
                      onPress={() =>
                        setForm(prev => ({
                          ...prev,
                          technicalReportingId: auth._id,
                        }))
                      }
                      style={[styles.chip, selected && styles.chipActive]}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          selected && styles.chipTextActive,
                        ]}
                      >
                        {auth.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              <View style={styles.switchRow}>
                <Text style={styles.switchLabel}>PF Enabled</Text>
                <Switch
                  value={form.pfEnabled}
                  onValueChange={val =>
                    setForm(prev => ({ ...prev, pfEnabled: val }))
                  }
                  trackColor={{ false: colors.border, true: colors.primary }}
                />
              </View>

              <View style={styles.switchRow}>
                <Text style={styles.switchLabel}>Active Employee</Text>
                <Switch
                  value={form.isActive}
                  onValueChange={val =>
                    setForm(prev => ({ ...prev, isActive: val }))
                  }
                  trackColor={{ false: colors.border, true: colors.primary }}
                />
              </View>

              <TouchableOpacity
                onPress={handleSave}
                disabled={saving}
                testID="hr-emp-form-save"
                style={[styles.primaryModalBtn, saving && styles.btnDisabled]}
              >
                {saving ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <CheckCircleIcon size={16} color="#FFFFFF" />
                    <Text style={styles.primaryModalBtnText}>
                      {editingUser ? 'Save Changes' : 'Create Employee'}
                    </Text>
                  </>
                )}
              </TouchableOpacity>
              <View style={styles.modalBottomPad} />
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
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  kpiStrip: { flexDirection: 'row', gap: 6, flex: 1 },
  kpiChip: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 7,
    alignItems: 'center',
  },
  kpiGreen: { backgroundColor: '#ECFDF5', borderColor: '#A7F3D0' },
  kpiAmber: { backgroundColor: '#FFFBEB', borderColor: '#FDE68A' },
  kpiValue: { fontSize: 15, fontWeight: '900', color: colors.textPrimary },
  kpiLabel: { fontSize: 10, fontWeight: '700', color: colors.textSecondary },
  kpiGreenText: { color: '#15803D' },
  kpiAmberText: { color: '#B45309' },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.primary,
    paddingHorizontal: 13,
    paddingVertical: 11,
    borderRadius: 12,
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
  inlineFilterHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  filterGroupLabel: {
    fontSize: 11.5,
    fontWeight: '800',
    color: colors.textSecondary,
    marginTop: 2,
  },
  clearLink: { fontSize: 12, fontWeight: '800', color: colors.primary },
  filterRow: { gap: 6, paddingVertical: 2 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 99,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipActiveSecondary: {
    backgroundColor: colors.tealBadgeBg,
    borderColor: colors.tealBadgeBorder,
  },
  chipText: { fontSize: 11.5, fontWeight: '700', color: colors.textSecondary },
  chipTextActive: { color: '#FFFFFF' },
  chipTextActiveSecondary: { color: colors.primary },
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
  stateText: { fontSize: 13, color: colors.textSecondary, textAlign: 'center' },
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
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.tealBadgeBg,
    borderWidth: 1,
    borderColor: colors.tealBadgeBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 14, fontWeight: '900', color: colors.primary },
  cardMain: { flex: 1 },
  cardTitle: { fontSize: 14.5, fontWeight: '800', color: colors.textPrimary },
  cardSub: { fontSize: 12, color: colors.textSecondary, marginTop: 1 },
  cardMeta: { fontSize: 11, fontWeight: '700', color: colors.textMuted, marginTop: 1 },
  statusBadge: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: 99 },
  badgeGreen: { backgroundColor: '#ECFDF5' },
  badgeAmber: { backgroundColor: '#FFFBEB' },
  statusBadgeText: { fontSize: 11, fontWeight: '800' },
  textGreen: { color: '#15803D' },
  textAmber: { color: '#B45309' },
  authorityRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: colors.background,
    gap: 8,
  },
  authorityText: { flex: 1, fontSize: 11.5, color: colors.textSecondary },
  salaryText: { fontSize: 12, fontWeight: '800', color: colors.textPrimary },
  cardActions: { flexDirection: 'row', gap: 8 },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.tealBadgeBorder,
    backgroundColor: colors.tealBadgeBg,
    paddingVertical: 8,
  },
  actionBtnText: { fontSize: 12, fontWeight: '800', color: colors.primary },
  deleteBtn: {
    backgroundColor: colors.dangerBg,
    borderColor: '#FECACA',
  },
  deleteBtnText: { color: colors.dangerText },
  modalBackdrop: {
    flex: 1,
    backgroundColor: colors.backdrop,
    justifyContent: 'center',
    padding: 16,
  },
  modalCard: {
    backgroundColor: colors.surface,
    borderRadius: 20,
    maxHeight: '88%',
    overflow: 'hidden',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  modalTitle: { fontSize: 16.5, fontWeight: '900', color: colors.textPrimary },
  modalBody: { paddingHorizontal: 18, paddingTop: 12 },
  detailName: { fontSize: 18, fontWeight: '900', color: colors.textPrimary },
  detailRole: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textSecondary,
    marginBottom: 12,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.background,
    gap: 12,
  },
  detailLabel: { fontSize: 12.5, fontWeight: '700', color: colors.textSecondary },
  detailVal: {
    fontSize: 12.5,
    fontWeight: '800',
    color: colors.textPrimary,
    flexShrink: 1,
    textAlign: 'right',
  },
  detailFooter: { paddingVertical: 16 },
  errorBox: {
    backgroundColor: colors.dangerBg,
    borderRadius: 10,
    padding: 10,
    marginBottom: 8,
  },
  errorText: { fontSize: 12.5, fontWeight: '700', color: colors.dangerText },
  inputLabel: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.textSecondary,
    marginTop: 10,
    marginBottom: 5,
  },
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
  optionWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.background,
  },
  switchLabel: { fontSize: 13, fontWeight: '700', color: colors.textPrimary },
  primaryModalBtn: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.primary,
    borderRadius: 12,
    paddingVertical: 12,
  },
  btnDisabled: { opacity: 0.65 },
  primaryModalBtnText: { fontSize: 13.5, fontWeight: '800', color: '#FFFFFF' },
  retryBtn: { paddingHorizontal: 22 },
  modalBottomPad: { height: 24 },
}));
