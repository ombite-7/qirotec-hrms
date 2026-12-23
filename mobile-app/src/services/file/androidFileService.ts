import { pick, types } from '@react-native-documents/picker';
import {
  CachesDirectoryPath,
  DocumentDirectoryPath,
  downloadFile,
  writeFile,
} from '@dr.pogodin/react-native-fs';
import { generatePDF } from 'react-native-html-to-pdf';
import Share from 'react-native-share';

export interface PickedDocumentFile {
  uri: string;
  name: string;
  type: string;
  size?: number | null;
}

const sanitizeFileName = (name: string) =>
  name.replace(/[^a-zA-Z0-9._-]/g, '_') || `file_${Date.now()}`;

const ensureFileUri = (filePath: string) =>
  filePath.startsWith('file://') ? filePath : `file://${filePath}`;

/**
 * Shares or opens a local file using Android's native share / open-with sheet.
 */
export const shareLocalFile = async (params: {
  filePath: string;
  mimeType: string;
  title?: string;
  fileName?: string;
}): Promise<{ filePath: string; shared: boolean }> => {
  const result = await Share.open({
    url: ensureFileUri(params.filePath),
    type: params.mimeType,
    title: params.title || 'Open or Share File',
    filename: params.fileName,
    failOnCancel: false,
  });
  return {
    filePath: params.filePath,
    shared: !result?.dismissedAction,
  };
};

/**
 * Writes UTF-8 text (such as backend CSV output) to app cache storage and
 * opens Android's share/open sheet.
 */
export const saveAndShareTextFile = async (params: {
  content: string;
  fileName: string;
  mimeType: string;
  title?: string;
}): Promise<{ filePath: string; shared: boolean }> => {
  if (!params.content) {
    throw new Error('Cannot save an empty file.');
  }
  const safeName = sanitizeFileName(params.fileName);
  const baseDir = CachesDirectoryPath || DocumentDirectoryPath;
  const filePath = `${baseDir}/${safeName}`;
  await writeFile(filePath, params.content, 'utf8');
  return shareLocalFile({
    filePath,
    mimeType: params.mimeType,
    title: params.title || safeName,
    fileName: safeName,
  });
};

/**
 * Downloads an authenticated binary PDF from the backend and opens Android's
 * share/open sheet.
 */
export const downloadAndShareAuthenticatedPdf = async (params: {
  url: string;
  headers: Record<string, string>;
  fileName: string;
  title?: string;
}): Promise<{ filePath: string; shared: boolean }> => {
  const safeName = sanitizeFileName(params.fileName);
  const baseDir = CachesDirectoryPath || DocumentDirectoryPath;
  const toFile = `${baseDir}/${safeName}`;

  const { promise } = downloadFile({
    fromUrl: params.url,
    toFile,
    headers: params.headers,
  });
  const res = await promise;
  if (res.statusCode < 200 || res.statusCode >= 300 || res.bytesWritten <= 0) {
    throw new Error(
      `Failed to download PDF (status ${res.statusCode}).`,
    );
  }
  return shareLocalFile({
    filePath: toFile,
    mimeType: 'application/pdf',
    title: params.title || safeName,
    fileName: safeName,
  });
};

/**
 * Generates a real PDF file on Android from HTML markup.
 */
export const generatePdfFromHtml = async (params: {
  html: string;
  fileName: string;
}): Promise<string> => {
  const baseName = sanitizeFileName(params.fileName).replace(/\.pdf$/i, '');
  const res = await generatePDF({
    html: params.html,
    fileName: baseName,
    base64: false,
  });
  if (!res?.filePath) {
    throw new Error('Failed to generate PDF file.');
  }
  return res.filePath;
};

/**
 * Opens the native Android document picker for PDF / Word / text files.
 * Returns an empty array if the user cancels.
 */
export const pickDocumentFiles = async (
  allowMultiSelection = false,
): Promise<PickedDocumentFile[]> => {
  try {
    const results = await pick({
      type: [types.pdf, types.doc, types.docx, types.plainText],
      allowMultiSelection,
    });
    return (Array.isArray(results) ? results : []).map(item => ({
      uri: item.uri,
      name: item.name || `document_${Date.now()}.pdf`,
      type: item.type || 'application/pdf',
      size: item.size,
    }));
  } catch (err: any) {
    const code = String(err?.code || '');
    const msg = String(err?.message || '').toLowerCase();
    if (
      code === 'DOCUMENT_PICKER_CANCELED' ||
      msg.includes('cancel')
    ) {
      return [];
    }
    throw err;
  }
};
