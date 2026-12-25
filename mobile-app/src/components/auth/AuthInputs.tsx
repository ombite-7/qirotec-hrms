import React, { useState } from 'react';
import {
  Text,
  TextInput,
  TextInputProps,
  TouchableOpacity,
  View,
} from 'react-native';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import {
  EyeIcon,
  EyeOffIcon,
  KeyRoundIcon,
  LockIcon,
  MailIcon,
  UserIcon,
} from './AuthIcons';
import { createThemedStyles } from '../../theme/themedStyles';

export type AuthInputIconName = 'user' | 'lock' | 'mail' | 'key';

const renderFieldIcon = (name: AuthInputIconName, color: string, size: number) => {
  switch (name) {
    case 'user':
      return <UserIcon size={size} color={color} />;
    case 'lock':
      return <LockIcon size={size} color={color} />;
    case 'mail':
      return <MailIcon size={size} color={color} />;
    case 'key':
      return <KeyRoundIcon size={size} color={color} />;
  }
};

interface UnderlineInputProps extends TextInputProps {
  iconName: AuthInputIconName;
  isPassword?: boolean;
  showPassword?: boolean;
  onTogglePassword?: () => void;
}

export const UnderlineInput: React.FC<UnderlineInputProps> = ({
  iconName,
  isPassword = false,
  showPassword = false,
  onTogglePassword,
  style,
  ...rest
}) => {
  const styles = getStyles();
  const [focused, setFocused] = useState(false);

  return (
    <View
      style={[
        styles.underlineWrapper,
        focused && styles.underlineWrapperFocused,
      ]}
    >
      <View style={styles.leftIcon}>
        {renderFieldIcon(iconName, focused ? colors.primary : colors.textSecondary, 18)}
      </View>
      <TextInput
        {...rest}
        secureTextEntry={isPassword && !showPassword}
        placeholderTextColor={colors.textMuted}
        onFocus={e => {
          setFocused(true);
          rest.onFocus?.(e);
        }}
        onBlur={e => {
          setFocused(false);
          rest.onBlur?.(e);
        }}
        style={[styles.underlineInput, isPassword && styles.inputWithToggle, style]}
      />
      {isPassword && onTogglePassword && (
        <TouchableOpacity
          onPress={onTogglePassword}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          accessibilityRole="button"
          accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
          style={styles.eyeButton}
        >
          {showPassword ? (
            <EyeOffIcon size={18} color={colors.primary} />
          ) : (
            <EyeIcon size={18} color={colors.textMuted} />
          )}
        </TouchableOpacity>
      )}
    </View>
  );
};

interface RoundedInputProps extends TextInputProps {
  label: string;
  iconName: AuthInputIconName;
  isPassword?: boolean;
  showPassword?: boolean;
  onTogglePassword?: () => void;
}

export const RoundedInput: React.FC<RoundedInputProps> = ({
  label,
  iconName,
  isPassword = false,
  showPassword = false,
  onTogglePassword,
  style,
  ...rest
}) => {
  const styles = getStyles();
  const [focused, setFocused] = useState(false);

  return (
    <View style={styles.roundedGroup}>
      <Text style={styles.roundedLabel}>{label}</Text>
      <View
        style={[
          styles.roundedBox,
          focused && styles.roundedBoxFocused,
        ]}
      >
        <View style={styles.roundedIcon}>
          {renderFieldIcon(iconName, focused ? colors.primary : colors.secondary, 20)}
        </View>
        <TextInput
          {...rest}
          secureTextEntry={isPassword && !showPassword}
          placeholderTextColor={colors.textMuted}
          onFocus={e => {
            setFocused(true);
            rest.onFocus?.(e);
          }}
          onBlur={e => {
            setFocused(false);
            rest.onBlur?.(e);
          }}
          style={[styles.roundedInput, isPassword && styles.inputWithToggle, style]}
        />
        {isPassword && onTogglePassword && (
          <TouchableOpacity
            onPress={onTogglePassword}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            accessibilityRole="button"
            accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
            style={styles.eyeButton}
          >
            {showPassword ? (
              <EyeOffIcon size={18} color={colors.primary} />
            ) : (
              <EyeIcon size={18} color={colors.textMuted} />
            )}
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
};

const getStyles = createThemedStyles(() => ({
  underlineWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1.5,
    borderBottomColor: colors.border,
    paddingVertical: 10,
    position: 'relative',
  },
  underlineWrapperFocused: {
    borderBottomColor: colors.primary,
  },
  leftIcon: {
    marginRight: 14,
  },
  underlineInput: {
    flex: 1,
    color: colors.textPrimary,
    paddingVertical: 2,
    ...typography.input,
  },
  inputWithToggle: {
    paddingRight: 32,
  },
  eyeButton: {
    position: 'absolute',
    right: 0,
    padding: 4,
  },
  roundedGroup: {
    gap: 6,
  },
  roundedLabel: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.4,
    textTransform: 'uppercase',
    color: 'rgba(18, 99, 126, 0.75)',
    marginLeft: 2,
  },
  roundedBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
    borderWidth: 1.2,
    borderColor: colors.border,
    backgroundColor: colors.background,
    paddingHorizontal: 14,
    height: 52,
    position: 'relative',
  },
  roundedBoxFocused: {
    borderColor: colors.primary,
    backgroundColor: colors.surface,
  },
  roundedIcon: {
    marginRight: 12,
  },
  roundedInput: {
    flex: 1,
    color: colors.primary,
    fontSize: 14.5,
    fontWeight: '600',
  },
}));
