import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

/*
 * Optional second-stage adapter. OCR remains the first stage. If
 * CATALOG_VISION_CMD is configured, it must print one JSON object describing
 * package-design/logo signals, for example:
 * {"brand":"Nivea","productLine":"Lip Balm","color":"Cherry","confidence":0.94}
 */
export async function analyzePackageDesign(file) {
  const command = process.env.CATALOG_VISION_CMD;
  if (!command) return { engine: 'unavailable', signals: {} };
  try {
    const { stdout } = await execFileAsync(command, [file], { windowsHide: true, maxBuffer: 512 * 1024 });
    const parsed = JSON.parse(stdout);
    return { engine: 'external', signals: parsed && typeof parsed === 'object' ? parsed : {} };
  } catch (error) {
    return { engine: 'external', signals: {}, error: error.message };
  }
}
