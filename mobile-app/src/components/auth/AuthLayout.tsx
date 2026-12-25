import React from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { createThemedStyles } from '../../theme/themedStyles';

const qiroLogo = require('../../assets/images/qiro-logo.png');

interface AuthLayoutProps {
  title: string;
  avatarIcon: React.ReactNode;
  activeTab: 'login' | 'recover';
  onTabPress?: (tab: 'login' | 'recover') => void;
  showHeaderTabs?: boolean;
  children: React.ReactNode;
}

export const AuthLayout: React.FC<AuthLayoutProps> = ({
  title,
  avatarIcon,
  activeTab,
  onTabPress,
  showHeaderTabs = true,
  children,
}) => {
  const styles = getStyles();
  return (
    <SafeAreaView style={styles.safeArea}>
      {/* Background Decorative Bubbles matching web Login/ForgotPassword */}
      <View pointerEvents="none" style={styles.bubbleTopLeft} />
      <View pointerEvents="none" style={styles.bubbleBottomRight} />
      <View pointerEvents="none" style={styles.bubbleTopRight} />
      <View pointerEvents="none" style={styles.bubbleBottomLeft} />

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.card}>
            {/* Top Branded Header */}
            <View style={styles.banner}>
              <View style={styles.bannerContent}>
                <View style={styles.brandRow}>
                  <View style={styles.logoBadge}>
                    <Image source={qiroLogo} style={styles.logoImg} resizeMode="contain" />
                  </View>
                  <View>
                    <Text style={styles.brandTitle}>QiroTech HRMS</Text>
                    <Text style={styles.brandSubtitle}>Qirotech Innovation Pvt. Ltd.</Text>
                  </View>
                </View>

                {showHeaderTabs && onTabPress && (
                  <View style={styles.toggleRow}>
                    <TouchableOpacity
                      activeOpacity={0.85}
                      onPress={() => onTabPress('login')}
                      style={[
                        styles.togglePill,
                        activeTab === 'login' && styles.togglePillActive,
                      ]}
                      accessibilityRole="tab"
                      accessibilityState={{ selected: activeTab === 'login' }}
                    >
                      <Text
                        style={[
                          styles.toggleText,
                          activeTab === 'login' && styles.toggleTextActive,
                        ]}
                      >
                        LOGIN
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      activeOpacity={0.85}
                      onPress={() => onTabPress('recover')}
                      style={[
                        styles.togglePill,
                        activeTab === 'recover' && styles.togglePillActive,
                      ]}
                      accessibilityRole="tab"
                      accessibilityState={{ selected: activeTab === 'recover' }}
                    >
                      <Text
                        style={[
                          styles.toggleText,
                          activeTab === 'recover' && styles.toggleTextActive,
                        ]}
                      >
                        RECOVER
                      </Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            </View>

            {/* Form Body */}
            <View style={styles.body}>
              <View style={styles.avatarHeader}>
                <View style={styles.avatarOuter}>
                  <View style={styles.avatarInner}>{avatarIcon}</View>
                </View>
                <Text style={styles.title}>{title}</Text>
              </View>

              {children}
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const getStyles = createThemedStyles(() => ({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingVertical: 24,
  },
  bubbleTopLeft: {
    position: 'absolute',
    top: -90,
    left: -70,
    width: 240,
    height: 240,
    borderRadius: 120,
    backgroundColor: colors.secondary,
    opacity: 0.1,
  },
  bubbleBottomRight: {
    position: 'absolute',
    bottom: -120,
    right: -90,
    width: 280,
    height: 280,
    borderRadius: 140,
    backgroundColor: colors.primary,
    opacity: 0.06,
  },
  bubbleTopRight: {
    position: 'absolute',
    top: -110,
    right: 24,
    width: 200,
    height: 200,
    borderRadius: 100,
    backgroundColor: colors.secondary,
    opacity: 0.08,
  },
  bubbleBottomLeft: {
    position: 'absolute',
    bottom: -110,
    left: 24,
    width: 200,
    height: 200,
    borderRadius: 100,
    backgroundColor: colors.primary,
    opacity: 0.08,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    alignSelf: 'center',
    backgroundColor: colors.surface,
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.35,
    shadowRadius: 28,
    elevation: 8,
  },
  banner: {
    backgroundColor: colors.elevated,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    justifyContent: 'center',
  },
  bannerContent: {
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 14,
    flexDirection: 'column',
    alignItems: 'stretch',
    gap: 12,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  logoBadge: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 4,
  },
  logoImg: {
    width: 28,
    height: 28,
  },
  brandTitle: {
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  brandSubtitle: {
    color: colors.textSecondary,
    fontSize: 10.5,
    fontWeight: '600',
  },
  toggleRow: {
    flexDirection: 'row',
    alignSelf: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 999,
    padding: 3,
  },
  togglePill: {
    paddingHorizontal: 18,
    paddingVertical: 6,
    borderRadius: 999,
  },
  togglePillActive: {
    backgroundColor: colors.primary,
  },
  toggleText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: colors.textSecondary,
    letterSpacing: 0.6,
  },
  toggleTextActive: {
    color: '#FFFFFF',
  },
  body: {
    paddingHorizontal: 26,
    paddingTop: 26,
    paddingBottom: 28,
  },
  avatarHeader: {
    alignItems: 'center',
    marginBottom: 26,
  },
  avatarOuter: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 4,
    borderColor: colors.border,
    backgroundColor: colors.secondary,
    marginBottom: 14,
    overflow: 'hidden',
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 14,
    elevation: 6,
  },
  avatarInner: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
  },
  title: {
    ...typography.headingCaps,
    color: colors.primary,
    textTransform: 'uppercase',
  },
}));
