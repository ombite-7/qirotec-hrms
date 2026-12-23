import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import App from '../App';
import {
  mockForgotPassword,
  mockLogin,
  mockResetPassword,
} from '../src/services/mockAuthService';
import { getDashboardRoute, isLeaderRole } from '../src/utils/roleRouting';

test('renders Login & Authentication root screen', async () => {
  let tree: ReactTestRenderer.ReactTestRenderer | undefined;
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(<App />);
  });
  expect(tree).toBeDefined();
});

test('roleRouting matches website role & position rules', () => {
  expect(getDashboardRoute({ role: 'admin' })).toBe('/admin-dashboard');
  expect(getDashboardRoute({ role: 'manager' })).toBe('/manager-dashboard');
  expect(getDashboardRoute({ role: 'hr' })).toBe('/hr-dashboard');
  expect(getDashboardRoute({ role: 'employee' })).toBe('/employee-dashboard');
  expect(getDashboardRoute({ role: 'team_lead', position: 'Team Lead' })).toBe('/leader-dashboard');
  expect(isLeaderRole({ role: 'employee', position: 'Tech Lead' })).toBe(true);
});

test('mockAuthService handles login, forgot-password, and reset-password flows', async () => {
  const session = await mockLogin('admin@qirotech.com', 'admin@123');
  expect(session.role).toBe('admin');

  await expect(mockLogin('admin@qirotech.com', 'wrong')).rejects.toThrow(
    'Invalid email or password',
  );

  const forgotRes = await mockForgotPassword('employee@qirotech.com');
  expect(forgotRes.demoOtp).toBe('123456');

  await expect(
    mockResetPassword('employee@qirotech.com', '000000', 'newpass123'),
  ).rejects.toThrow('Invalid OTP code.');

  const resetRes = await mockResetPassword(
    'employee@qirotech.com',
    '123456',
    'newpass123',
  );
  expect(resetRes.message).toContain('Password reset successfully');

  const updatedSession = await mockLogin('employee@qirotech.com', 'newpass123');
  expect(updatedSession.role).toBe('employee');
});
