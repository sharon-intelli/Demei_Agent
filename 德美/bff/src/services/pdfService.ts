import type { GlucoseData, PDFParseResult } from '../types/index.js';
import { v4 as uuidv4 } from 'uuid';

// 模拟 PDF 解析（实际项目中使用 pdf-parse）
export async function parsePDF(buffer: Buffer): Promise<PDFParseResult> {
  try {
    // 在实际项目中，这里会使用 pdf-parse 来解析 PDF
    // import pdf from 'pdf-parse';
    // const data = await pdf(buffer);
    // const text = data.text;

    // 模拟解析结果
    const reportId = uuidv4();

    // 模拟从 PDF 中提取的血糖数据
    const parsedData: GlucoseData = {
      TIR: 72.5,
      TAR: 18.3,
      TAR_1: 14.2,
      TAR_2: 4.1,
      TBR: 9.2,
      TBR_1: 7.8,
      TBR_2: 1.4,
      averageGlucose: 128,
      lastUpdated: new Date().toISOString(),
    };

    return {
      success: true,
      reportId,
      parsedData,
    };
  } catch (error) {
    console.error('PDF Parse Error:', error);
    return {
      success: false,
      error: '无法解析 PDF 文件，请确保上传的是有效的血糖报告',
    };
  }
}

// 从 PDF 文本中提取血糖数据
export function extractGlucoseData(text: string): GlucoseData | null {
  try {
    // 正则表达式匹配常见的血糖报告格式
    const patterns = {
      TIR: /TIR[:\s]*(\d+\.?\d*)%?/i,
      TAR: /TAR[:\s]*(\d+\.?\d*)%?/i,
      TAR_1: /TAR[_\s]?1[:\s]*(\d+\.?\d*)%?/i,
      TAR_2: /TAR[_\s]?2[:\s]*(\d+\.?\d*)%?/i,
      TBR: /TBR[:\s]*(\d+\.?\d*)%?/i,
      TBR_1: /TBR[_\s]?1[:\s]*(\d+\.?\d*)%?/i,
      TBR_2: /TBR[_\s]?2[:\s]*(\d+\.?\d*)%?/i,
      averageGlucose: /(?:平均血糖|Average Glucose|平均值)[:\s]*(\d+\.?\d*)/i,
    };

    const data: GlucoseData = {
      TIR: 0,
      TAR: 0,
      TAR_1: 0,
      TAR_2: 0,
      TBR: 0,
      TBR_1: 0,
      TBR_2: 0,
    };

    for (const [key, pattern] of Object.entries(patterns)) {
      const match = text.match(pattern);
      if (match) {
        const value = parseFloat(match[1]);
        if (!isNaN(value)) {
          (data as Record<string, number>)[key] = value;
        }
      }
    }

    data.lastUpdated = new Date().toISOString();

    return data;
  } catch (error) {
    console.error('Extract Glucose Data Error:', error);
    return null;
  }
}

// 验证血糖数据有效性
export function validateGlucoseData(data: GlucoseData): boolean {
  // TIR + TAR + TBR 应该接近 100%
  const total = data.TIR + data.TAR + data.TBR;
  if (Math.abs(total - 100) > 5) {
    return false;
  }

  // 所有值应该在 0-100 范围内
  const values = [data.TIR, data.TAR, data.TAR_1, data.TAR_2, data.TBR, data.TBR_1, data.TBR_2];
  for (const value of values) {
    if (value < 0 || value > 100) {
      return false;
    }
  }

  return true;
}
