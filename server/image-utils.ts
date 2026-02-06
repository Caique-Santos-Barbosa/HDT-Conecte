import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';

const UPLOAD_DIR = path.join(process.cwd(), 'uploads', 'email-images');

function ensureUploadDir() {
  if (!fs.existsSync(UPLOAD_DIR)) {
    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  }
}

export function convertBase64ImagesToHosted(html: string, baseUrl: string): string {
  ensureUploadDir();

  let result = html;
  const processed = new Map<string, string>();
  const dataUriPrefix = 'data:image/';

  let searchStart = 0;
  while (true) {
    const idx = result.indexOf(dataUriPrefix, searchStart);
    if (idx === -1) break;

    const semiIdx = result.indexOf(';base64,', idx);
    if (semiIdx === -1 || semiIdx - idx > 40) {
      searchStart = idx + 10;
      continue;
    }

    const imageType = result.substring(idx + 11, semiIdx);
    const base64Start = semiIdx + 8;

    let base64End = base64Start;
    while (base64End < result.length) {
      const ch = result.charCodeAt(base64End);
      if (
        (ch >= 65 && ch <= 90) ||  // A-Z
        (ch >= 97 && ch <= 122) || // a-z
        (ch >= 48 && ch <= 57) ||  // 0-9
        ch === 43 ||  // +
        ch === 47 ||  // /
        ch === 61 ||  // =
        ch === 10 ||  // newline
        ch === 13 ||  // carriage return
        ch === 32     // space
      ) {
        base64End++;
      } else {
        break;
      }
    }

    if (base64End - base64Start < 100) {
      searchStart = base64End;
      continue;
    }

    const fullDataUri = result.substring(idx, base64End);
    const base64Data = result.substring(base64Start, base64End).replace(/\s/g, '');

    if (processed.has(fullDataUri)) {
      const hostedUrl = processed.get(fullDataUri)!;
      result = result.substring(0, idx) + hostedUrl + result.substring(base64End);
      searchStart = idx + hostedUrl.length;
      continue;
    }

    try {
      const buffer = Buffer.from(base64Data, 'base64');
      const hash = crypto.createHash('md5').update(buffer).digest('hex');
      const ext = imageType === 'jpeg' ? 'jpg' : imageType === 'svg+xml' ? 'svg' : imageType;
      const filename = `${hash}.${ext}`;
      const filePath = path.join(UPLOAD_DIR, filename);

      if (!fs.existsSync(filePath)) {
        fs.writeFileSync(filePath, buffer);
        console.log(`Email image saved: ${filename} (${(buffer.length / 1024).toFixed(1)} KB)`);
      }

      const hostedUrl = `${baseUrl}/api/email-images/${filename}`;
      processed.set(fullDataUri, hostedUrl);
      result = result.substring(0, idx) + hostedUrl + result.substring(base64End);
      searchStart = idx + hostedUrl.length;
    } catch (err) {
      console.error('Failed to extract base64 image:', err);
      searchStart = base64End;
    }
  }

  const imageCount = processed.size;
  if (imageCount > 0) {
    console.log(`Converted ${imageCount} base64 image(s) to hosted URLs`);
  }

  return result;
}

export function getAppBaseUrl(): string {
  if (process.env.APP_BASE_URL) {
    return process.env.APP_BASE_URL.replace(/\/$/, '');
  }

  if (process.env.REPLIT_DEPLOYMENT_URL) {
    return `https://${process.env.REPLIT_DEPLOYMENT_URL}`;
  }

  if (process.env.REPLIT_DEV_DOMAIN) {
    return `https://${process.env.REPLIT_DEV_DOMAIN}`;
  }

  const port = process.env.PORT || '5000';
  return `http://localhost:${port}`;
}
