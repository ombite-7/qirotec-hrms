import React, { useState } from 'react';
import {
  Linking,
  Modal,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { pick } from '@react-native-documents/picker';
import { UploadableFilePart } from '../../services/api/employeeApi';
import {
  DOCUMENT_LABELS,
  EmployeeDocumentKey,
  EmployeeDocumentRecord,
  EmployeeProfile,
} from '../../services/mockEmployeeService';
import { colors } from '../../theme/colors';
import { formatISTDMY } from '../../utils/dateUtils';
import { EyeIcon, FileTextIcon, UploadIcon } from '../common/AppIcons';
import { createThemedStyles } from '../../theme/themedStyles';

interface EmployeeDocumentsSectionProps {
  profile: EmployeeProfile | null;
  stagedFiles: Partial<Record<EmployeeDocumentKey, UploadableFilePart | null>>;
  uploading: boolean;
  onStageFile: (key: EmployeeDocumentKey, file: UploadableFilePart | null) => void;
  onCommitFiles: () => void;
  onShowToast: (type: 'success' | 'error' | 'info', message: string) => void;
}

const SAMPLE_FILENAMES: Record<EmployeeDocumentKey, string[]> = {
  passportPhoto: ['passport-photo-2026.jpg', 'id-photo-scan.png'],
  tenthMarksheet: ['10th-marksheet.pdf', 'ssc-certificate.pdf'],
  twelthDiplomaMarksheet: ['12th-marksheet.pdf', 'diploma-cert.pdf'],
  graduationMarksheet: ['graduation-degree.pdf', 'convocation-cert.pdf'],
  bankPassbookPhoto: ['hdfc-passbook-clear.jpg', 'cancelled-cheque.png'],
  aadharFront: ['aadhaar-front.jpg', 'aadhaar-front.pdf'],
  aadharBack: ['aadhaar-back.jpg', 'aadhaar-back.pdf'],
  panCard: ['pan-card-scan.jpg', 'e-pan-document.pdf'],
  cv: ['Sneha-Nair-CV-2026.pdf', 'updated-resume.pdf'],
};

const getDocStatus = (doc?: EmployeeDocumentRecord) => {
  const styles = getStyles();
  if (doc?.verified) {
    return {
      label: 'Verified',
      badge: styles.badgeVerified,
      text: styles.badgeVerifiedText,
    };
  }
  if (doc?.rejectionReason) {
    return {
      label: 'Rejected',
      badge: styles.badgeRejected,
      text: styles.badgeRejectedText,
    };
  }
  if (doc?.path) {
    return {
      label: 'Pending',
      badge: styles.badgePending,
      text: styles.badgePendingText,
    };
  }
  return {
    label: 'Missing',
    badge: styles.badgeMissing,
    text: styles.badgeMissingText,
  };
};

export const EmployeeDocumentsSection: React.FC<
  EmployeeDocumentsSectionProps
> = ({
  profile,
  stagedFiles,
  uploading,
  onStageFile,
  onCommitFiles,
  onShowToast,
}) => {
  const styles = getStyles();
  const [previewDoc, setPreviewDoc] = useState<{
    key: EmployeeDocumentKey;
    label: string;
    record: EmployeeDocumentRecord;
  } | null>(null);

  const [pickerKey, setPickerKey] = useState<EmployeeDocumentKey | null>(null);
  const [customFilename, setCustomFilename] = useState('');

  const hasStaged = Object.values(stagedFiles).some(Boolean);
  const entries = Object.entries(DOCUMENT_LABELS) as [
    EmployeeDocumentKey,
    string,
  ][];

  const handleOpenPicker = (key: EmployeeDocumentKey) => {
    const doc = profile?.documents?.[key];
    if (doc?.verified) {
      onShowToast(
        'info',
        'Verified documents cannot be replaced unless unverified by Admin/HR.',
      );
      return;
    }
    setPickerKey(key);
    setCustomFilename('');
  };

  const handlePickDeviceFile = async () => {
    if (!pickerKey) return;
    try {
      const picked = await pick({ allowMultiSelection: false });
      const first = picked[0];
      if (first?.uri) {
        onStageFile(pickerKey, {
          uri: first.uri,
          name: first.name || `${pickerKey}.pdf`,
          type: first.type || 'application/octet-stream',
        });
        setPickerKey(null);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (!msg.toLowerCase().includes('cancel')) {
        onShowToast('error', 'Failed to pick document from device.');
      }
    }
  };

  const handleSelectSample = (filename: string) => {
    if (!pickerKey) return;
    onStageFile(pickerKey, { name: filename });
    setPickerKey(null);
  };

  const handleSelectCustom = () => {
    if (!pickerKey || !customFilename.trim()) {
      onShowToast('error', 'Please enter a valid filename.');
      return;
    }
    onStageFile(pickerKey, { name: customFilename.trim() });
    setPickerKey(null);
  };

  return (
    <>
      <View style={styles.container}>
        <View style={styles.headerBlock}>
          <View style={styles.headerTextCol}>
            <Text style={styles.sectionTitle}>
              Credential & Verification Registry
            </Text>
            <Text style={styles.sectionSub}>
              Upload, review, and monitor validation statuses for your identity
              documents.
            </Text>
          </View>
          {hasStaged && (
            <TouchableOpacity
              onPress={onCommitFiles}
              disabled={uploading}
              activeOpacity={0.85}
              testID="commit-staged-docs"
              style={[styles.commitBtn, uploading && styles.disabledBtn]}
            >
              <Text style={styles.commitBtnText}>
                {uploading ? 'Uploading...' : 'Commit Staged Files'}
              </Text>
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.cardsGrid}>
          {entries.map(([key, label]) => {
            const doc = profile?.documents?.[key] as
              | EmployeeDocumentRecord
              | undefined;
            const stagedFile = stagedFiles[key];
            const status = getDocStatus(doc);

            return (
              <View key={key} style={styles.docCard}>
                <View style={styles.docTop}>
                  <Text numberOfLines={1} style={styles.docLabel}>
                    {label}
                  </Text>
                  <View style={[styles.statusBadge, status.badge]}>
                    <Text style={[styles.statusBadgeText, status.text]}>
                      {status.label}
                    </Text>
                  </View>
                </View>

                {stagedFile ? (
                  <View style={styles.stagedRow}>
                    <Text style={styles.stagedCheck}>✓</Text>
                    <Text numberOfLines={1} style={styles.stagedName}>
                      {stagedFile.name}
                    </Text>
                    <TouchableOpacity
                      onPress={() => onStageFile(key, null)}
                      accessibilityLabel={`Clear staged ${label}`}
                    >
                      <Text style={styles.clearStaged}>✕</Text>
                    </TouchableOpacity>
                  </View>
                ) : (
                  <View style={styles.docInfoCol}>
                    <Text style={styles.docHint}>
                      {doc?.path
                        ? 'Document uploaded & saved.'
                        : 'No document registered.'}
                    </Text>
                    {Boolean(doc?.rejectionReason) && (
                      <View style={styles.rejectionBox}>
                        <Text style={styles.rejectionText}>
                          Rejected: {doc?.rejectionReason}
                        </Text>
                      </View>
                    )}
                  </View>
                )}

                <View style={styles.docActions}>
                  {Boolean(doc?.path) && (
                    <TouchableOpacity
                      onPress={() =>
                        doc && setPreviewDoc({ key, label, record: doc })
                      }
                      accessibilityLabel={`View ${label}`}
                      style={styles.actionIconBtn}
                    >
                      <EyeIcon size={16} color={colors.textSecondary} />
                    </TouchableOpacity>
                  )}
                  <TouchableOpacity
                    onPress={() => handleOpenPicker(key)}
                    accessibilityLabel={`Upload ${label}`}
                    testID={`upload-doc-${key}`}
                    style={styles.actionIconBtn}
                  >
                    <UploadIcon size={16} color={colors.primary} />
                  </TouchableOpacity>
                </View>
              </View>
            );
          })}
        </View>
      </View>

      {/* Document Preview Modal */}
      <Modal
        visible={Boolean(previewDoc)}
        transparent
        animationType="fade"
        onRequestClose={() => setPreviewDoc(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            {previewDoc && (
              <>
                <View style={styles.modalHeader}>
                  <View style={styles.modalTitleGroup}>
                    <FileTextIcon size={18} color={colors.primary} />
                    <Text style={styles.modalTitle}>{previewDoc.label}</Text>
                  </View>
                  <TouchableOpacity onPress={() => setPreviewDoc(null)}>
                    <Text style={styles.closeGlyph}>✕</Text>
                  </TouchableOpacity>
                </View>

                <View style={styles.previewMetaCard}>
                  <Text style={styles.previewMetaLabel}>VERIFICATION STATUS</Text>
                  <Text style={styles.previewMetaVal}>
                    {getDocStatus(previewDoc.record).label}
                  </Text>
                  {Boolean(previewDoc.record.uploadedAt) && (
                    <>
                      <Text style={styles.previewMetaLabelSpaced}>
                        UPLOADED ON
                      </Text>
                      <Text style={styles.previewMetaVal}>
                        {formatISTDMY(previewDoc.record.uploadedAt || '')}
                      </Text>
                    </>
                  )}
                  <Text style={styles.previewMetaLabelSpaced}>FILE PATH</Text>
                  <Text numberOfLines={2} style={styles.previewPath}>
                    {previewDoc.record.path}
                  </Text>
                </View>

                {Boolean(previewDoc.record.rejectionReason) && (
                  <View style={styles.rejectionBox}>
                    <Text style={styles.rejectionText}>
                      Rejection Reason: {previewDoc.record.rejectionReason}
                    </Text>
                  </View>
                )}

                <View style={styles.modalActions}>
                  <TouchableOpacity
                    onPress={() => setPreviewDoc(null)}
                    style={styles.secondaryBtn}
                  >
                    <Text style={styles.secondaryBtnText}>Close</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => {
                      const path = previewDoc.record.path || '';
                      Linking.openURL(path).catch(() =>
                        onShowToast('info', `Document URL: ${path}`),
                      );
                    }}
                    style={styles.primaryBtn}
                  >
                    <Text style={styles.primaryBtnText}>Open External</Text>
                  </TouchableOpacity>
                </View>
              </>
            )}
          </View>
        </View>
      </Modal>

      {/* Mock File Selector Modal */}
      <Modal
        visible={Boolean(pickerKey)}
        transparent
        animationType="fade"
        onRequestClose={() => setPickerKey(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            {pickerKey && (
              <>
                <View style={styles.modalHeader}>
                  <View style={styles.modalTitleGroup}>
                    <UploadIcon size={18} color={colors.primary} />
                    <Text style={styles.modalTitle}>
                      Select {DOCUMENT_LABELS[pickerKey]}
                    </Text>
                  </View>
                  <TouchableOpacity onPress={() => setPickerKey(null)}>
                    <Text style={styles.closeGlyph}>✕</Text>
                  </TouchableOpacity>
                </View>

                <TouchableOpacity
                  onPress={handlePickDeviceFile}
                  style={styles.primaryBtn}
                  testID="pick-device-doc-btn"
                >
                  <Text style={styles.primaryBtnText}>
                    Choose File from Device
                  </Text>
                </TouchableOpacity>

                <Text style={styles.pickerHint}>
                  Or select a filename for testing:
                </Text>

                <View style={styles.samplesList}>
                  {SAMPLE_FILENAMES[pickerKey].map(sample => (
                    <TouchableOpacity
                      key={sample}
                      onPress={() => handleSelectSample(sample)}
                      style={styles.sampleRow}
                    >
                      <FileTextIcon size={15} color={colors.primary} />
                      <Text style={styles.sampleName}>{sample}</Text>
                    </TouchableOpacity>
                  ))}
                </View>

                <View style={styles.customBox}>
                  <Text style={styles.previewMetaLabel}>
                    OR ENTER CUSTOM FILENAME
                  </Text>
                  <View style={styles.customRow}>
                    <TextInput
                      value={customFilename}
                      onChangeText={setCustomFilename}
                      placeholder="e.g. document-scan.pdf"
                      placeholderTextColor={colors.textMuted}
                      style={styles.customInput}
                    />
                    <TouchableOpacity
                      onPress={handleSelectCustom}
                      style={styles.stageBtn}
                    >
                      <Text style={styles.stageBtnText}>Stage</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </>
            )}
          </View>
        </View>
      </Modal>
    </>
  );
};

const getStyles = createThemedStyles(() => ({
  container: {
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    gap: 14,
  },
  headerBlock: {
    gap: 10,
  },
  headerTextCol: {
    gap: 3,
  },
  sectionTitle: {
    fontSize: 16.5,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  sectionSub: {
    fontSize: 12.5,
    color: colors.textSecondary,
    lineHeight: 18,
  },
  commitBtn: {
    alignSelf: 'flex-start',
    backgroundColor: colors.primary,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  disabledBtn: {
    opacity: 0.6,
  },
  commitBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  cardsGrid: {
    gap: 12,
  },
  docCard: {
    backgroundColor: colors.background,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    gap: 10,
  },
  docTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  docLabel: {
    flex: 1,
    fontSize: 12,
    fontWeight: '800',
    color: colors.textPrimary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  statusBadge: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  statusBadgeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  badgeVerified: {
    backgroundColor: '#F0FDF4',
    borderColor: '#BBF7D0',
  },
  badgeVerifiedText: { color: '#15803D' },
  badgeRejected: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
  },
  badgeRejectedText: { color: '#B91C1C' },
  badgePending: {
    backgroundColor: '#FFFBEB',
    borderColor: '#FDE68A',
  },
  badgePendingText: { color: '#B45309' },
  badgeMissing: {
    backgroundColor: colors.elevated,
    borderColor: '#D1D5DB',
  },
  badgeMissingText: { color: '#4B5563' },
  stagedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#F0FDF4',
    borderRadius: 9,
    borderWidth: 1,
    borderColor: '#BBF7D0',
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  stagedCheck: {
    fontSize: 12,
    fontWeight: '900',
    color: '#16A34A',
  },
  stagedName: {
    flex: 1,
    fontSize: 12,
    fontWeight: '700',
    color: colors.secondary,
  },
  clearStaged: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.dangerText,
    paddingHorizontal: 4,
  },
  docInfoCol: {
    gap: 6,
  },
  docHint: {
    fontSize: 11.5,
    color: colors.textMuted,
  },
  rejectionBox: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 9,
    padding: 8,
  },
  rejectionText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#DC2626',
    lineHeight: 15,
  },
  docActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 10,
  },
  actionIconBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: colors.backdrop,
    justifyContent: 'center',
    padding: 18,
  },
  modalCard: {
    backgroundColor: colors.surface,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 18,
    gap: 14,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.textPrimary,
    flex: 1,
  },
  closeGlyph: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textSecondary,
    paddingHorizontal: 4,
  },
  previewMetaCard: {
    backgroundColor: colors.background,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12,
  },
  previewMetaLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.textMuted,
    letterSpacing: 0.7,
  },
  previewMetaLabelSpaced: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.textMuted,
    letterSpacing: 0.7,
    marginTop: 10,
  },
  previewMetaVal: {
    fontSize: 13.5,
    fontWeight: '700',
    color: colors.textPrimary,
    marginTop: 2,
  },
  previewPath: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.secondary,
    marginTop: 2,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
  },
  secondaryBtn: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingVertical: 11,
    alignItems: 'center',
  },
  secondaryBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  primaryBtn: {
    flex: 1,
    backgroundColor: colors.primary,
    borderRadius: 12,
    paddingVertical: 11,
    alignItems: 'center',
  },
  primaryBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  pickerHint: {
    fontSize: 12.5,
    color: colors.textSecondary,
  },
  samplesList: {
    gap: 8,
  },
  sampleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    padding: 11,
  },
  sampleName: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.primary,
  },
  customBox: {
    gap: 6,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 10,
  },
  customRow: {
    flexDirection: 'row',
    gap: 8,
  },
  customInput: {
    flex: 1,
    height: 40,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 10,
    fontSize: 13,
    fontWeight: '600',
    color: colors.primary,
  },
  stageBtn: {
    backgroundColor: colors.primary,
    borderRadius: 10,
    paddingHorizontal: 14,
    justifyContent: 'center',
  },
  stageBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#FFFFFF',
  },
}));
