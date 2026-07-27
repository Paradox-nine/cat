import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

async function findCommand(command) {
  if (process.env.TESSERACT_CMD) return process.env.TESSERACT_CMD;
  try {
    const locator = process.platform === 'win32' ? 'where.exe' : 'which';
    const { stdout } = await execFileAsync(locator, [command], { windowsHide: true });
    return stdout.split(/\r?\n/).map((line) => line.trim()).find(Boolean) || null;
  } catch {
    return null;
  }
}

export async function detectOcr() {
  const command = await findCommand('tesseract');
  return { available: Boolean(command), command, language: process.env.TESSERACT_LANG || 'eng' };
}

export async function readTextFromImage(file, ocr) {
  if (!ocr.available) {
    return { text: '', engine: 'unavailable', error: 'Tesseract OCR was not found. Set TESSERACT_CMD or install Tesseract.' };
  }
  try {
    const [plain, sparse] = await Promise.all([
      execFileAsync(
        ocr.command,
        [file, 'stdout', '-l', ocr.language, '--psm', '6'],
        { windowsHide: true, maxBuffer: 2 * 1024 * 1024 }
      ),
      execFileAsync(
        ocr.command,
        [file, 'stdout', '-l', ocr.language, '--psm', '11'],
        { windowsHide: true, maxBuffer: 2 * 1024 * 1024 }
      )
    ]);
    const text = [...new Set(`${plain.stdout}\n${sparse.stdout}`.split(/\r?\n/).map((line) => line.trim()).filter(Boolean))].join('\n');
    return { text: text.trim(), engine: 'tesseract', passes: ['block', 'sparse'] };
  } catch (error) {
    return { text: '', engine: 'tesseract', error: error.stderr?.trim() || error.message };
  }
}
