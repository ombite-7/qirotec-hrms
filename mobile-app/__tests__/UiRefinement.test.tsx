import React from 'react';
import { KeyboardAvoidingView, ScrollView, Text } from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import { EmployeeHeader } from '../src/components/common/EmployeeHeader';
import { KeyboardAwareModal } from '../src/components/common/KeyboardAwareModal';
import { ThemeProvider, useTheme } from '../src/contexts/ThemeContext';
import { LoginScreen } from '../src/screens/auth/LoginScreen';
import { apiClient } from '../src/services/api/apiClient';
import {
  employeeCheckInApi,
  employeeCheckOutApi,
} from '../src/services/api/employeeApi';
import {
  applyThemeColors,
  colors,
  DARK_COLORS,
  LIGHT_COLORS,
} from '../src/theme/colors';
import { createThemedStyles } from '../src/theme/themedStyles';

const collectText = (root: ReactTestRenderer.ReactTestInstance): string =>
  root
    .findAll(node => node.type === ('Text' as any))
    .map(n =>
      n.children
        .map(c => (typeof c === 'string' || typeof c === 'number' ? String(c) : ''))
        .join(''),
    )
    .join(' | ');

describe('UI Refinement, Login Cleanup & Light/Dark Theme Preference', () => {
  test('LoginScreen removes demo-account buttons and building image while preserving auth form and keyboard handling', async () => {
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(async () => {
      renderer = ReactTestRenderer.create(
        <LoginScreen
          onNavigateForgotPassword={jest.fn()}
          onLoginSuccess={jest.fn()}
        />,
      );
    });

    const text = collectText(renderer.root);
    expect(text).toContain('LOGIN');
    expect(text).toContain('Forgot Password?');
    expect(text).toContain('Back home');
    expect(text).not.toContain('DEMO ACCOUNTS');

    const kav = renderer.root.findByType(KeyboardAvoidingView);
    expect(kav).toBeTruthy();

    const scroll = renderer.root.findByType(ScrollView);
    expect(scroll.props.keyboardShouldPersistTaps).toBe('handled');
    expect(scroll.props.keyboardDismissMode).toBe('on-drag');
  });

  test('Default theme is white/light and ThemeProvider toggles light and dark across headers', async () => {
    expect(colors.background).toBe(LIGHT_COLORS.background);
    expect(colors.background).toBe('#F9FAFB');
    expect(colors.surface).toBe('#FFFFFF');
    expect(colors.primary).toBe('#12637E');
    expect(DARK_COLORS.background).toBe('#060E1B');

    let latestMode = '';
    const ModeProbe = () => {
      const { mode } = useTheme();
      latestMode = mode;
      return null;
    };

    let renderer!: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(async () => {
      renderer = ReactTestRenderer.create(
        <ThemeProvider>
          <ModeProbe />
          <EmployeeHeader
            userName="Om Bite"
            userEmail="om@example.com"
            screenTitle="Dashboard"
            notifications={[]}
            onMarkRead={jest.fn()}
            onMarkAllRead={jest.fn()}
            onNotificationNavigate={jest.fn()}
            onLogout={jest.fn()}
          />
        </ThemeProvider>,
      );
    });

    expect(latestMode).toBe('light');
    const toggleBtn = renderer.root.findByProps({ testID: 'theme-toggle-button' });
    await ReactTestRenderer.act(async () => {
      toggleBtn.props.onPress();
    });
    expect(latestMode).toBe('dark');
  });

  test('KeyboardAwareModal wraps modal contents in KeyboardAvoidingView and ScrollView', async () => {
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(async () => {
      renderer = ReactTestRenderer.create(
        <KeyboardAwareModal visible onRequestClose={jest.fn()}>
          <Text>Form Content</Text>
        </KeyboardAwareModal>,
      );
    });

    const kav = renderer.root.findByType(KeyboardAvoidingView);
    const scroll = renderer.root.findByType(ScrollView);
    expect(kav).toBeTruthy();
    expect(scroll.props.keyboardShouldPersistTaps).toBe('handled');
    expect(scroll.props.keyboardDismissMode).toBe('on-drag');
  });

  test('createThemedStyles recomputes styles when theme switches between light and dark', () => {
    applyThemeColors('light');
    const getBoxStyles = createThemedStyles(() => ({
      box: {
        backgroundColor: colors.background,
        borderColor: colors.border,
      },
    }));

    expect(getBoxStyles().box.backgroundColor).toBe(LIGHT_COLORS.background);

    applyThemeColors('dark');
    expect(getBoxStyles().box.backgroundColor).toBe(DARK_COLORS.background);
    expect(getBoxStyles().box.borderColor).toBe(DARK_COLORS.border);

    applyThemeColors('light');
    expect(getBoxStyles().box.backgroundColor).toBe(LIGHT_COLORS.background);
  });

  test('employeeCheckInApi and employeeCheckOutApi handle direct attendance JSON responses', async () => {
    const postSpy = jest.spyOn(apiClient, 'post');
    postSpy.mockResolvedValueOnce({
      _id: 'att-1',
      date: '2026-12-24',
      checkIn: '2026-12-24T04:30:00.000Z',
      status: 'Present',
      breaks: [],
    });

    const checkInRecord = await employeeCheckInApi();
    expect(checkInRecord._id).toBe('att-1');
    expect(checkInRecord.status).toBe('Present');
    expect(checkInRecord.checkIn).toBe('2026-12-24T04:30:00.000Z');

    postSpy.mockResolvedValueOnce({
      _id: 'att-1',
      date: '2026-12-24',
      checkIn: '2026-12-24T04:30:00.000Z',
      checkOut: '2026-12-24T12:30:00.000Z',
      status: 'Present',
      breaks: [],
    });

    const checkOutRecord = await employeeCheckOutApi();
    expect(checkOutRecord._id).toBe('att-1');
    expect(checkOutRecord.checkOut).toBe('2026-12-24T12:30:00.000Z');
    expect(checkOutRecord.status).toBe('Present');

    postSpy.mockRestore();
  });
});
