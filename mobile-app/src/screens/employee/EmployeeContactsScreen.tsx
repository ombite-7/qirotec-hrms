import React, { useCallback, useState } from 'react';
import {
  Linking,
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
  ShieldIcon,
} from '../../components/common/AppIcons';
import { searchEmployeeContactsApi } from '../../services/api/employeeApi';
import { DirectoryEmployee } from '../../services/mockEmployeeService';
import { colors } from '../../theme/colors';
import { formatDMY } from '../../utils/dateUtils';
import { createThemedStyles } from '../../theme/themedStyles';

interface EmployeeContactsScreenProps {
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

export const EmployeeContactsScreen: React.FC<EmployeeContactsScreenProps> = ({
  onShowToast,
}) => {
  const styles = getStyles();
  const [searchTerm, setSearchTerm] = useState('');
  const [results, setResults] = useState<DirectoryEmployee[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [searched, setSearched] = useState(false);

  const fetchDirectory = useCallback(
    async (query = '') => {
      const trimmed = query.trim();
      if (!trimmed) {
        setError('Search query is required to lookup employees.');
        setResults([]);
        setLoading(false);
        setRefreshing(false);
        return;
      }
      setError('');
      setLoading(true);
      setSearched(true);
      try {
        const data = await searchEmployeeContactsApi(trimmed);
        setResults(Array.isArray(data) ? data : []);
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : 'Employee directory is currently inaccessible.';
        setError(msg);
        setResults([]);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [],
  );

  const handleSearch = () => {
    fetchDirectory(searchTerm);
  };

  const handleClear = () => {
    setSearchTerm('');
    setResults([]);
    setError('');
    setSearched(false);
  };

  const handleContactAction = async (type: 'mail' | 'tel', value?: string) => {
    if (!value) return;
    const url = type === 'mail' ? `mailto:${value}` : `tel:${value}`;
    try {
      await Linking.openURL(url);
    } catch {
      onShowToast('info', `${type === 'mail' ? 'Email' : 'Phone'}: ${value}`);
    }
  };

  return (
    <ScrollView
keyboardShouldPersistTaps="handled"
keyboardDismissMode="on-drag"
      style={styles.scroll}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            fetchDirectory(searchTerm.trim());
          }}
          colors={[colors.primary]}
        />
      }
    >
      {/* Header (matches SharedContactEmployee.jsx) */}
      <View style={styles.headerBlock}>
        <View style={styles.accessBadge}>
          <ShieldIcon size={13} color={colors.primary} />
          <Text style={styles.accessBadgeText}>
            EMPLOYEE ACCESS — DIRECTORY
          </Text>
        </View>
      </View>

      {/* Search Card */}
      <View style={styles.searchCard}>
        <View style={styles.searchInputWrap}>
          <SearchIcon size={17} color={colors.textMuted} />
          <TextInput
            value={searchTerm}
            onChangeText={setSearchTerm}
            onSubmitEditing={handleSearch}
            returnKeyType="search"
            placeholder="Search by Name, Email, Phone, or Department..."
            placeholderTextColor={colors.textMuted}
            style={styles.searchInput}
          />
          {Boolean(searchTerm) && (
            <TouchableOpacity onPress={handleClear} style={styles.clearIconBtn}>
              <Text style={styles.clearIconText}>✕</Text>
            </TouchableOpacity>
          )}
        </View>

        <TouchableOpacity
          onPress={handleSearch}
          disabled={loading}
          activeOpacity={0.85}
          style={[styles.searchBtn, loading && styles.disabledBtn]}
        >
          <Text style={styles.searchBtnText}>
            {loading ? 'Searching...' : '→ Search'}
          </Text>
        </TouchableOpacity>

        {Boolean(error) && <Text style={styles.errorText}>{error}</Text>}
      </View>

      {/* Directory List Card */}
      <View style={styles.directoryCard}>
        <View style={styles.directoryHeader}>
          <View style={styles.directoryTitleGroup}>
            <BriefcaseIcon size={17} color={colors.primary} />
            <Text style={styles.directoryTitle}>Personnel Directory</Text>
          </View>
          <View style={styles.countChip}>
            <Text style={styles.countChipText}>
              {searched ? `${results.length} EMPLOYEES` : 'SEARCH ABOVE'}
            </Text>
          </View>
        </View>

        {loading ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyTitle}>Loading personnel directory...</Text>
          </View>
        ) : !searched ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyTitle}>
              ENTER A NAME, EMAIL, OR PHONE TO SEARCH
            </Text>
          </View>
        ) : results.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyTitle}>NO EMPLOYEES FOUND</Text>
          </View>
        ) : (
          <View style={styles.cardsGap}>
            {results.map(employee => (
              <View key={employee._id} style={styles.employeeCard}>
                {/* Identity Row */}
                <View style={styles.cardTopRow}>
                  <View style={styles.identityGroup}>
                    <View style={styles.avatar}>
                      <Text style={styles.avatarText}>
                        {getInitials(employee.name)}
                      </Text>
                    </View>
                    <View style={styles.identityCol}>
                      <Text numberOfLines={1} style={styles.empName}>
                        {employee.name || 'Anonymous'}
                      </Text>
                      <Text numberOfLines={1} style={styles.empPosition}>
                        {employee.position || 'Employee'}
                        {employee.department ? ` · ${employee.department}` : ''}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.statusPill}>
                    <Text style={styles.statusPillText}>Active</Text>
                  </View>
                </View>

                {/* Contact Actions */}
                <View style={styles.contactRows}>
                  <TouchableOpacity
                    disabled={!employee.email}
                    onPress={() => handleContactAction('mail', employee.email)}
                    style={styles.contactItem}
                  >
                    <MailIcon size={13} color={colors.secondary} />
                    <Text numberOfLines={1} style={styles.contactText}>
                      {employee.email || '—'}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    disabled={!employee.phone}
                    onPress={() => handleContactAction('tel', employee.phone)}
                    style={styles.contactItem}
                  >
                    <PhoneIcon size={13} color={colors.secondary} />
                    <Text numberOfLines={1} style={styles.contactText}>
                      {employee.phone || '—'}
                    </Text>
                  </TouchableOpacity>
                </View>

                {/* Location & Tenure */}
                <View style={styles.metaFooter}>
                  <View style={styles.metaItem}>
                    <MapPinIcon size={12} color={colors.textSecondary} />
                    <Text style={styles.metaText}>
                      {employee.address || 'Office'}
                    </Text>
                  </View>

                  <View style={styles.datesGroup}>
                    {Boolean(employee.dateOfBirth) && (
                      <View style={styles.metaItem}>
                        <CalendarIcon size={11} color={colors.textSecondary} />
                        <Text style={styles.metaText}>
                          Born: {formatDMY(employee.dateOfBirth || '')}
                        </Text>
                      </View>
                    )}
                    <Text style={styles.joinedText}>
                      Joined:{' '}
                      {employee.dateOfJoining
                        ? formatDMY(employee.dateOfJoining)
                        : 'TBD'}
                    </Text>
                  </View>
                </View>
              </View>
            ))}
          </View>
        )}
      </View>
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
  headerBlock: {
    gap: 10,
  },
  headerTitleRow: {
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
  headerTitleCol: {
    flex: 1,
  },
  pageTitle: {
    fontSize: 23,
    fontWeight: '900',
    color: colors.textPrimary,
    letterSpacing: -0.4,
  },
  pageSubtitle: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.textMuted,
    letterSpacing: 0.7,
    marginTop: 2,
  },
  accessBadge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(18, 99, 126, 0.06)',
    borderWidth: 1,
    borderColor: 'rgba(18, 99, 126, 0.14)',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  accessBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.primary,
    letterSpacing: 0.6,
  },
  searchCard: {
    backgroundColor: colors.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    gap: 10,
  },
  searchInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 14,
    paddingHorizontal: 12,
    height: 46,
  },
  searchInput: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '600',
    color: colors.primary,
    paddingVertical: 0,
  },
  clearIconBtn: {
    padding: 4,
  },
  clearIconText: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.textSecondary,
  },
  searchBtn: {
    backgroundColor: colors.primary,
    borderRadius: 14,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  disabledBtn: {
    opacity: 0.6,
  },
  errorText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.dangerText,
  },
  directoryCard: {
    backgroundColor: colors.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    gap: 12,
  },
  directoryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingBottom: 12,
  },
  directoryTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  directoryTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: colors.textPrimary,
  },
  countChip: {
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  countChipText: {
    fontSize: 9.5,
    fontWeight: '800',
    color: colors.secondary,
    letterSpacing: 0.6,
  },
  emptyBox: {
    paddingVertical: 32,
    paddingHorizontal: 12,
    alignItems: 'center',
  },
  emptyTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.textMuted,
    textAlign: 'center',
    letterSpacing: 0.6,
  },
  cardsGap: {
    gap: 10,
  },
  employeeCard: {
    backgroundColor: colors.background,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 13,
    gap: 10,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  identityGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  identityCol: {
    flex: 1,
  },
  empName: {
    fontSize: 14.5,
    fontWeight: '800',
    color: colors.primary,
  },
  empPosition: {
    fontSize: 11.5,
    fontWeight: '600',
    color: colors.secondary,
    marginTop: 1,
  },
  statusPill: {
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#BBF7D0',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  statusPillText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#15803D',
  },
  contactRows: {
    gap: 6,
  },
  contactItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  contactText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: colors.textPrimary,
    flex: 1,
  },
  metaFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 8,
    gap: 8,
    flexWrap: 'wrap',
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  datesGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  joinedText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.primary,
  },
}));
