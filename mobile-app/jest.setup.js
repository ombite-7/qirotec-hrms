/* eslint-env jest */
jest.mock('@dr.pogodin/react-native-fs', () => ({
  __esModule: true,
  CachesDirectoryPath: '/data/user/0/com.qirotechrmsmobile/cache',
  DocumentDirectoryPath: '/data/user/0/com.qirotechrmsmobile/files',
  writeFile: jest.fn(async () => undefined),
  downloadFile: jest.fn(() => ({
    jobId: 1,
    promise: Promise.resolve({ statusCode: 200, bytesWritten: 1024 }),
  })),
}));

jest.mock('react-native-share', () => ({
  __esModule: true,
  default: {
    open: jest.fn(async () => ({ success: true, dismissedAction: false })),
  },
}));

jest.mock('react-native-html-to-pdf', () => ({
  __esModule: true,
  generatePDF: jest.fn(async opts => ({
    filePath: `/data/user/0/com.qirotechrmsmobile/cache/${opts?.fileName || 'doc'}.pdf`,
  })),
}));

jest.mock('@react-native-documents/picker', () => ({
  __esModule: true,
  pick: jest.fn(async () => [
    {
      uri: 'content://com.android.providers.downloads/document/101',
      name: 'Candidate_CV.pdf',
      type: 'application/pdf',
      size: 20480,
    },
  ]),
  types: {
    pdf: 'application/pdf',
    doc: 'application/msword',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    plainText: 'text/plain',
  },
}));


jest.mock('@react-native-firebase/messaging', () => ({
  __esModule: true,
  AuthorizationStatus: {
    NOT_DETERMINED: -1,
    DENIED: 0,
    AUTHORIZED: 1,
    PROVISIONAL: 2,
  },
  getMessaging: jest.fn(() => ({})),
  requestPermission: jest.fn(async () => 0),
  getToken: jest.fn(async () => ''),
  onTokenRefresh: jest.fn(() => jest.fn()),
  onMessage: jest.fn(() => jest.fn()),
  onNotificationOpenedApp: jest.fn(() => jest.fn()),
  getInitialNotification: jest.fn(async () => null),
  setBackgroundMessageHandler: jest.fn(),
}));
