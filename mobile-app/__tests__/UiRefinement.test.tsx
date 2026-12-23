import React from 'react';
import { KeyboardAvoidingView, ScrollView, Text } from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import { KeyboardAwareModal } from '../src/components/common/KeyboardAwareModal';
import { LoginScreen } from '../src/screens/auth/LoginScreen';
import { colors } from '../src/theme/colors';

const collectText = (root: ReactTestRenderer.ReactTestInstance): string =>
  root
    .findAll(node => node.type === ('Text' as any))
    .map(n =>
      n.children
        .map(c => (typeof c === 'string' || typeof c === 'number' ? String(c) : ''))
        .join(''),
    )
    .join(' | ');

describe('UI Refinement, Login Cleanup & Dark Theme Parity', () => {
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

  test('Dark theme colors match Qirotec HRMS dark reference palette', () => {
    expect(colors.background).toBe('#060E1B');
    expect(colors.surface).toBe('#0C192C');
    expect(colors.elevated).toBe('#102138');
    expect(colors.primary).toBe('#1CA3C8');
    expect(colors.textPrimary).toBe('#F8FAFC');
    expect(colors.border).toBe('#1B2D45');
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
});
