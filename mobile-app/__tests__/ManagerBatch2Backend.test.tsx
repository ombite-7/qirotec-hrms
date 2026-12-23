import React from 'react';
import ReactTestRenderer from 'react-test-renderer';

const mockGetGenericPassword = jest.fn();

jest.mock('react-native-keychain', () => ({
  ACCESSIBLE: {
    WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'AccessibleWhenUnlockedThisDeviceOnly',
  },
  setGenericPassword: jest.fn(async () => ({
    service: 'com.qirotechrmsmobile.auth',
  })),
  getGenericPassword: (...args: unknown[]) => mockGetGenericPassword(...args),
  resetGenericPassword: jest.fn(async () => true),
}));

import { HRProfileScreen } from '../src/screens/hr/HRProfileScreen';
import {
  approveManagerLeaveApi,
  getManagerHiringCandidatesApi,
  getManagerLeavesApi,
  getManagerLetterUsersApi,
  getManagerProfileApi,
  getManagerVerificationUsersApi,
  pickManagerProfileDocumentApi,
  sendManagerLetterApi,
  updateManagerProfileApi,
  verifyManagerUserDocumentApi,
} from '../src/services/api/managerApi';

const flush = (ms = 80) =>
  new Promise<void>(resolve => setTimeout(resolve, ms));

const extractText = (node: ReactTestRenderer.ReactTestInstance): string =>
  node.children
    .map(child => (typeof child === 'string' ? child : extractText(child)))
    .join(' ');

const mockResponse = (status: number, body: unknown, statusText = 'OK'): Response =>
  ({
    ok: status >= 200 && status < 300,
    status,
    statusText,
    text: async () =>
      body === undefined || body === null
        ? ''
        : typeof body === 'string'
        ? body
        : JSON.stringify(body),
  }) as unknown as Response;

const usersFixture = [
  {
    _id: 'u-adm-1',
    name: 'Super Admin',
    email: 'admin@qirotech.com',
    role: 'admin',
    position: 'Admin',
    salary: 2400000,
    isActive: true,
  },
  {
    _id: 'u-mgr-1',
    name: 'Sanjay Kapoor',
    email: 'manager@qirotech.com',
    role: 'manager',
    position: 'Manager',
    salary: 1800000,
    isActive: true,
  },
  {
    _id: 'u-emp-1',
    name: 'Riya Sharma',
    email: 'riya@qirotech.com',
    employeeId: 'QTI010',
    role: 'employee',
    position: 'Full Stack Developer',
    department: 'Engineering',
    salary: 600000,
    isActive: true,
  },
];

describe('Manager Batch 2 Backend Integration', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    jest.clearAllMocks();
    mockGetGenericPassword.mockResolvedValue({
      username: 'session',
      password: JSON.stringify({
        token: 'manager-jwt-token',
        id: 'u-mgr-1',
        name: 'Sanjay Kapoor',
        email: 'manager@qirotech.com',
        role: 'manager',
        position: 'Manager',
      }),
    });
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('scopes Leave Management & Generate Letter recipients to Manager-visible roles', async () => {
    const fetchMock = jest.fn(async (url: string, init?: RequestInit) => {
      if (url.endsWith('/admin/leave/all')) {
        return mockResponse(200, [
          {
            _id: 'lv-mgr',
            user: { _id: 'u-mgr-1', name: 'Sanjay Kapoor', role: 'manager' },
            leaveType: 'Casual',
            fromDate: '2026-12-28T00:00:00.000Z',
            toDate: '2026-12-28T00:00:00.000Z',
            status: 'Pending',
          },
          {
            _id: 'lv-emp',
            user: { _id: 'u-emp-1', name: 'Riya Sharma', role: 'employee' },
            leaveType: 'Casual',
            fromDate: '2026-12-28T00:00:00.000Z',
            toDate: '2026-12-28T00:00:00.000Z',
            status: 'Pending',
          },
        ]);
      }
      if (url.endsWith('/admin/leave/lv-emp/approve') && init?.method === 'PATCH') {
        return mockResponse(200, {
          _id: 'lv-emp',
          user: { _id: 'u-emp-1', name: 'Riya Sharma', role: 'employee' },
          leaveType: 'Casual',
          fromDate: '2026-12-28T00:00:00.000Z',
          toDate: '2026-12-28T00:00:00.000Z',
          status: 'Approved',
        });
      }
      if (url.endsWith('/admin/management/users')) {
        return mockResponse(200, usersFixture);
      }
      if (url.endsWith('/admin/send-letter') && init?.method === 'POST') {
        return mockResponse(200, { message: 'Letter sent' });
      }
      return mockResponse(404, {});
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const leaves = await getManagerLeavesApi();
    expect(leaves).toHaveLength(1);
    expect(leaves[0].userName).toBe('Riya Sharma');

    const approved = await approveManagerLeaveApi('lv-emp', 'Approved');
    expect(approved.status).toBe('Approved');

    const recipients = await getManagerLetterUsersApi();
    expect(recipients).toHaveLength(1);
    expect(recipients[0].email).toBe('riya@qirotech.com');

    const sent = await sendManagerLetterApi({
      recipientName: 'Riya Sharma',
      recipientEmail: 'riya@qirotech.com',
      employeeType: 'Full-Time',
      category: 'Offer Letter',
      position: 'Full-Stack Developer',
    });
    expect(sent.recipientEmail).toBe('riya@qirotech.com');
  });

  it('calls Hiring Pipeline & Profile Verification endpoints with Manager scope', async () => {
    const fetchMock = jest.fn(async (url: string, init?: RequestInit) => {
      if (url.endsWith('/admin/hiring/candidates')) {
        return mockResponse(200, [
          {
            _id: 'cand-1',
            name: 'Kabir Joshi',
            email: 'kabir@example.com',
            phone: '9876543210',
            role: 'Full-Stack Developer',
            source: 'LinkedIn',
            status: 'New',
          },
        ]);
      }
      if (url.endsWith('/admin/verification/employees')) {
        return mockResponse(200, [
          {
            _id: 'u-emp-1',
            name: 'Riya Sharma',
            email: 'riya@qirotech.com',
            role: 'employee',
            profileVerified: false,
            documents: {
              panCard: { path: 'https://ik.imagekit.io/qirotec/pan.jpg', verified: false },
            },
          },
        ]);
      }
      if (
        url.endsWith('/admin/verification/u-emp-1/document/panCard') &&
        init?.method === 'PATCH'
      ) {
        return mockResponse(200, {
          user: {
            _id: 'u-emp-1',
            name: 'Riya Sharma',
            email: 'riya@qirotech.com',
            role: 'employee',
            profileVerified: true,
            documents: {
              panCard: { path: 'https://ik.imagekit.io/qirotec/pan.jpg', verified: true },
            },
          },
        });
      }
      return mockResponse(404, {});
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const candidates = await getManagerHiringCandidatesApi();
    expect(candidates).toHaveLength(1);

    const verifUsers = await getManagerVerificationUsersApi();
    expect(verifUsers).toHaveLength(1);

    const verified = await verifyManagerUserDocumentApi('u-emp-1', 'panCard', true);
    expect(verified.profileVerified).toBe(true);
  });

  it('calls GET/PUT /admin/profile and renders HRProfileScreen without Organization Hierarchy and with error/retry', async () => {
    let failFirst = true;
    const managerProfile = {
      _id: 'u-mgr-1',
      name: 'Sanjay Kapoor',
      email: 'manager@qirotech.com',
      employeeId: 'QTI002',
      department: 'Management',
      position: 'Manager',
      role: 'manager',
      phone: '9820010002',
      address: 'Pune, India',
      profileVerified: true,
      reportingManager: { name: 'Super Admin', position: 'Admin' },
      documents: {
        bankIFSC: 'HDFC0001234',
        bankAccountNumber: '1234567890',
        panCard: { path: 'https://ik.imagekit.io/qirotec/mgr-pan.jpg', verified: true },
      },
    };

    const fetchMock = jest.fn(async (url: string, init?: RequestInit) => {
      if (url.endsWith('/admin/profile') && (!init?.method || init.method === 'GET')) {
        if (failFirst) {
          failFirst = false;
          return mockResponse(500, { message: 'Profile failed' });
        }
        return mockResponse(200, managerProfile);
      }
      if (url.endsWith('/admin/profile') && init?.method === 'PUT') {
        return mockResponse(200, {
          message: 'Profile updated successfully',
          user: { ...managerProfile, phone: '9820099999' },
        });
      }
      return mockResponse(404, {});
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    let tree!: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(async () => {
      tree = ReactTestRenderer.create(
        <HRProfileScreen
          onShowToast={jest.fn()}
          hideOrganizationHierarchy
          getProfileFn={getManagerProfileApi}
          updateProfileFn={updateManagerProfileApi}
          pickDocFn={pickManagerProfileDocumentApi}
        />,
      );
      await flush(120);
    });

    expect(tree.root.findByProps({ testID: 'hr-profile-error' })).toBeTruthy();

    await ReactTestRenderer.act(async () => {
      tree.root.findByProps({ testID: 'hr-profile-retry' }).props.onPress();
      await flush(120);
    });

    const text = extractText(tree.root);
    expect(text).toContain('Sanjay Kapoor');
    expect(text).not.toContain('Organization Hierarchy');

    const updated = await updateManagerProfileApi(
      { phone: '9820099999', address: 'Pune, India' },
      ['panCard'],
      {
        panCard: {
          uri: 'content://doc/1',
          name: 'pan.pdf',
          type: 'application/pdf',
        },
      },
    );
    expect(updated.phone).toBe('9820099999');

    await ReactTestRenderer.act(async () => {
      tree.unmount();
    });
  });
});
