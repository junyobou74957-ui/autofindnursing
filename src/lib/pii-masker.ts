/**
 * PII (個人識別情報) マスキングモジュール
 *
 * LLMにデータを送信する前に個人識別情報を除去・マスキングします。
 * 介護・医療という要配慮個人情報を扱うため、厳格な匿名化を行います。
 */

// 日本の電話番号パターン
const PHONE_PATTERNS = [
  /0\d{1,4}-\d{1,4}-\d{4}/g,           // 一般的な形式: 03-1234-5678
  /0\d{9,10}/g,                          // ハイフンなし: 0312345678
  /\+81[-\s]?\d{1,4}[-\s]?\d{1,4}[-\s]?\d{4}/g, // 国際形式: +81-3-1234-5678
];

// 日本の郵便番号パターン
const POSTAL_CODE_PATTERNS = [
  /〒?\d{3}-\d{4}/g,
  /〒?\d{7}/g,
];

// 日本の住所パターン（番地レベルの詳細）
const ADDRESS_DETAIL_PATTERNS = [
  /\d+丁目\d+番\d*号?/g,
  /\d+番地\d*号?/g,
  /[0-9０-９]+-[0-9０-９]+-[0-9０-９]+/g,
];

// メールアドレスパターン
const EMAIL_PATTERN = /[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}/g;

// クレジットカード番号パターン
const CREDIT_CARD_PATTERN = /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g;

// マイナンバーパターン（12桁数字）
const MY_NUMBER_PATTERN = /\b\d{4}\s?\d{4}\s?\d{4}\b/g;

// 日本人の名前（漢字・ひらがな・カタカナ）
// 注意: 名前の検出は完全ではないため、コンテキストに基づいて補完する
const NAME_CONTEXT_PATTERNS = [
  // 「〇〇さん」「〇〇様」の形式
  /[ぁ-ん]{2,5}さん/g,
  /[ぁ-ん]{2,5}様/g,
  /[ァ-ヶー]{2,6}さん/g,
  /[ァ-ヶー]{2,6}様/g,
  // 「名前は〇〇」「私は〇〇」
  /(?:名前|氏名|お名前)(?:は|が|：|:)\s*[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff]{2,8}/g,
  /私の名前は[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff]{2,8}/g,
];

export interface MaskingResult {
  maskedText: string;
  detectedPIITypes: string[];
}

/**
 * テキスト内のPIIを検出してマスキングする
 */
export function maskPII(text: string): MaskingResult {
  let maskedText = text;
  const detectedPIITypes: string[] = [];

  // 電話番号のマスキング
  for (const pattern of PHONE_PATTERNS) {
    if (pattern.test(maskedText)) {
      detectedPIITypes.push("電話番号");
      maskedText = maskedText.replace(pattern, "[電話番号]");
    }
    pattern.lastIndex = 0; // resetRegex
  }

  // メールアドレスのマスキング
  if (EMAIL_PATTERN.test(maskedText)) {
    detectedPIITypes.push("メールアドレス");
    maskedText = maskedText.replace(EMAIL_PATTERN, "[メールアドレス]");
  }
  EMAIL_PATTERN.lastIndex = 0;

  // 郵便番号のマスキング
  for (const pattern of POSTAL_CODE_PATTERNS) {
    if (pattern.test(maskedText)) {
      detectedPIITypes.push("郵便番号");
      maskedText = maskedText.replace(pattern, "[郵便番号]");
    }
    pattern.lastIndex = 0;
  }

  // 詳細住所のマスキング（番地レベル）
  for (const pattern of ADDRESS_DETAIL_PATTERNS) {
    if (pattern.test(maskedText)) {
      detectedPIITypes.push("詳細住所");
      maskedText = maskedText.replace(pattern, "[住所詳細]");
    }
    pattern.lastIndex = 0;
  }

  // クレジットカード番号のマスキング
  if (CREDIT_CARD_PATTERN.test(maskedText)) {
    detectedPIITypes.push("クレジットカード番号");
    maskedText = maskedText.replace(CREDIT_CARD_PATTERN, "[カード番号]");
  }
  CREDIT_CARD_PATTERN.lastIndex = 0;

  // 名前のコンテキストマスキング
  for (const pattern of NAME_CONTEXT_PATTERNS) {
    if (pattern.test(maskedText)) {
      detectedPIITypes.push("氏名");
      maskedText = maskedText.replace(pattern, "[氏名]");
    }
    pattern.lastIndex = 0;
  }

  return {
    maskedText,
    detectedPIITypes: [...new Set(detectedPIITypes)], // 重複除去
  };
}

/**
 * ケアレシーバー情報をLLM用の匿名化テキストに変換する
 * 実名・連絡先・詳細住所は含めず、介護に必要な属性情報のみ送信する
 */
export function anonymizeCareReceiver(careReceiver: {
  age?: number | null;
  gender?: string | null;
  care_level?: string | null;
  dementia_level?: string | null;
  required_medical_care?: unknown;
  mobility_level?: string | null;
  adl_score?: number | null;
  preferred_prefecture?: string | null;
  preferred_city?: string | null;
  monthly_budget_min?: number | null;
  monthly_budget_max?: number | null;
  move_in_timing?: string | null;
  notes?: string | null;
}): string {
  const parts: string[] = [];

  if (careReceiver.age) parts.push(`年齢: ${careReceiver.age}歳`);
  if (careReceiver.gender) {
    const genderMap: Record<string, string> = {
      male: "男性",
      female: "女性",
      other: "その他",
      unknown: "不明",
    };
    parts.push(`性別: ${genderMap[careReceiver.gender] || careReceiver.gender}`);
  }
  if (careReceiver.care_level) {
    const careLevelMap: Record<string, string> = {
      support1: "要支援1",
      support2: "要支援2",
      care1: "要介護1",
      care2: "要介護2",
      care3: "要介護3",
      care4: "要介護4",
      care5: "要介護5",
    };
    parts.push(`介護度: ${careLevelMap[careReceiver.care_level] || careReceiver.care_level}`);
  }
  if (careReceiver.dementia_level) {
    const dementiaMap: Record<string, string> = {
      none: "認知症なし",
      mild: "軽度認知症",
      moderate: "中等度認知症",
      severe: "重度認知症",
    };
    parts.push(`認知症: ${dementiaMap[careReceiver.dementia_level] || careReceiver.dementia_level}`);
  }
  const medicalCareArr = Array.isArray(careReceiver.required_medical_care)
    ? (careReceiver.required_medical_care as string[])
    : [];
  if (medicalCareArr.length) {
    const medicalCareMap: Record<string, string> = {
      tube_feeding: "経管栄養",
      suction: "痰吸引",
      oxygen_therapy: "酸素療法",
      insulin_injection: "インスリン注射",
      tracheotomy: "気管切開",
      iv_drip: "点滴",
      oral_care: "口腔ケア",
      skin_care: "褥瘡ケア",
    };
    const careItems = medicalCareArr.map((c) => medicalCareMap[c] || c);
    parts.push(`必要医療ケア: ${careItems.join("、")}`);
  }
  if (careReceiver.mobility_level) {
    const mobilityMap: Record<string, string> = {
      independent: "自立歩行",
      cane: "杖使用",
      walker: "歩行器使用",
      wheelchair: "車椅子",
      bedridden: "寝たきり",
    };
    parts.push(`移動能力: ${mobilityMap[careReceiver.mobility_level] || careReceiver.mobility_level}`);
  }
  if (careReceiver.adl_score !== null && careReceiver.adl_score !== undefined) {
    parts.push(`ADLスコア: ${careReceiver.adl_score}/100`);
  }
  // 希望エリアは都道府県・市区町村レベルまで（番地・建物名は含めない）
  if (careReceiver.preferred_prefecture) {
    parts.push(`希望地域: ${careReceiver.preferred_prefecture}${careReceiver.preferred_city || ""}`);
  }
  if (
    careReceiver.monthly_budget_min !== null &&
    careReceiver.monthly_budget_max !== null
  ) {
    parts.push(
      `月額予算: ${careReceiver.monthly_budget_min}〜${careReceiver.monthly_budget_max}万円`
    );
  } else if (careReceiver.monthly_budget_max) {
    parts.push(`月額予算: 〜${careReceiver.monthly_budget_max}万円`);
  }
  if (careReceiver.move_in_timing) {
    const timingMap: Record<string, string> = {
      urgent: "緊急（できるだけ早く）",
      within_1month: "1ヶ月以内",
      within_3months: "3ヶ月以内",
      within_6months: "6ヶ月以内",
      undecided: "未定",
    };
    parts.push(`入居希望: ${timingMap[careReceiver.move_in_timing] || careReceiver.move_in_timing}`);
  }
  // notesは直接含めるが、事前にPIIマスキングを適用
  if (careReceiver.notes) {
    const { maskedText } = maskPII(careReceiver.notes);
    parts.push(`その他: ${maskedText}`);
  }

  return parts.join("\n");
}
