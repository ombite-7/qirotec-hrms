import { UserRole } from '../utils/roleRouting';

export interface MockUser {
  id: string;
  name: string;
  email: string;
  password: string;
  role: UserRole;
  position: string;
}

export interface AuthSession {
  token: string;
  id: string;
  name: string;
  email: string;
  role: UserRole;
  position: string;
}

const mockUsers: MockUser[] = [
  {
    id: 'u-admin-01',
    name: 'Admin User',
    email: 'admin@qirotech.com',
    password: 'admin@123',
    role: 'admin',
    position: 'Admin',
  },
  {
    id: 'u-mgr-01',
    name: 'Rohan Kulkarni',
    email: 'manager@qirotech.com',
    password: 'manager@123',
    role: 'manager',
    position: 'Manager',
  },
  {
    id: 'u-hr-01',
    name: 'Priya Shah',
    email: 'hr@qirotech.com',
    password: 'hr@123',
    role: 'hr',
    position: 'HR',
  },
  {
    id: 'u-lead-01',
    name: 'Aarav Mehta',
    email: 'leader@qirotech.com',
    password: 'leader@123',
    role: 'team_lead',
    position: 'Team Lead',
  },
  {
    id: 'u-techlead-01',
    name: 'Kunal Joshi',
    email: 'techlead@qirotech.com',
    password: 'techlead@123',
    role: 'tech_lead',
    position: 'Tech Lead',
  },
  {
    id: 'u-emp-01',
    name: 'Om Mehta',
    email: 'employee@qirotech.com',
    password: 'employee@123',
    role: 'employee',
    position: 'Frontend Developer',
  },
];

export const DEMO_ACCOUNTS = mockUsers.map(u => ({
  label: u.role === 'team_lead' ? 'Leader' : u.position,
  email: u.email,
  password: u.password,
}));

interface ResetEntry {
  otp: string;
  expiresAt: number;
}

const activeResetTokens = new Map<string, ResetEntry>();

const delay = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));

export const mockLogin = async (email: string, password: string): Promise<AuthSession> => {
  await delay(650);
  const originalEmail = typeof email === 'string' ? email.trim() : '';
  const normalizedEmail = originalEmail.toLowerCase();

  if (!originalEmail || !password) {
    throw new Error('Invalid email or password');
  }

  const user = mockUsers.find(
    u => u.email === originalEmail || u.email.toLowerCase() === normalizedEmail,
  );

  if (!user || user.password !== password) {
    throw new Error('Invalid email or password');
  }

  return {
    token: `mock-jwt-${user.id}-${Date.now()}`,
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    position: user.position,
  };
};

export const mockForgotPassword = async (
  email: string,
): Promise<{ message: string; demoOtp: string }> => {
  await delay(650);
  const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  if (!cleanEmail) {
    throw new Error('Please enter your email address.');
  }

  const user = mockUsers.find(u => u.email.toLowerCase() === cleanEmail);
  if (!user) {
    throw new Error('No registered account found with this email.');
  }

  const otp = '123456';
  activeResetTokens.set(cleanEmail, {
    otp,
    expiresAt: Date.now() + 10 * 60 * 1000,
  });

  return {
    message: 'OTP sent to your registered email successfully.',
    demoOtp: otp,
  };
};

export const mockResetPassword = async (
  email: string,
  otp: string,
  newPassword: string,
): Promise<{ message: string }> => {
  await delay(650);
  const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  if (!cleanEmail || !otp.trim() || !newPassword) {
    throw new Error('Email, OTP, and new password are required.');
  }

  const tokenData = activeResetTokens.get(cleanEmail);
  if (!tokenData || tokenData.otp !== otp.trim()) {
    throw new Error('Invalid OTP code.');
  }

  if (tokenData.expiresAt < Date.now()) {
    activeResetTokens.delete(cleanEmail);
    throw new Error('OTP has expired. Please request a new OTP.');
  }

  const user = mockUsers.find(u => u.email.toLowerCase() === cleanEmail);
  if (user) {
    user.password = newPassword;
  }
  activeResetTokens.delete(cleanEmail);

  return {
    message: 'Password reset successfully. Please login with your new password.',
  };
};

export const mockLogout = async (): Promise<{ message: string }> => {
  await delay(200);
  return { message: 'Logged out' };
};
