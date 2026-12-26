import { AgentColor, AgentMember, EngineMode, WorkshopPhase } from '../types';

export interface AgentLiveStatusInfo {
  speakerLabel: string;
  roleLabel?: string;
  verbPhrase: string;
  color: AgentColor;
}

function getRolePhrases(roleText: string, nameText: string, phase: WorkshopPhase): string[] {
  const combined = `${roleText} ${nameText}`.toLowerCase();

  if (
    /red\s*team|critic|skeptic|qa|audit|devil|จับผิด|วิจารณ์|ทดสอบ|ตรวจ/.test(combined)
  ) {
    return [
      'กำลังจับผิดและหาช่องโหว่...',
      'กำลังไล่เช็ก Edge Case และความเสี่ยง...',
      'กำลังเทียบตรรกะกับกฎ Project Bible...',
    ];
  }

  if (
    /dev|engineer|coder|program|tech|full.?stack|frontend|backend|พัฒนา|โค้ด|วิศวกร/.test(
      combined
    )
  ) {
    return [
      'กำลังร่างโครงสร้างโค้ดและ Patch...',
      'กำลังตรวจเช็ก Syntax และการทำงานร่วมกัน...',
      'กำลังประกอบชิ้นส่วนลง Workbench...',
    ];
  }

  if (
    /architect|system|strategist|planner|lead|director|ระบบ|วางแผน|สถาปนิก|กลยุทธ์/.test(
      combined
    )
  ) {
    return [
      'กำลังวางพิมพ์เขียวและเชื่อมโยงระบบ...',
      'กำลังจัดลำดับความสำคัญของแนวทาง...',
      'กำลังสรุปโครงสร้างหลักให้ทีม...',
    ];
  }

  if (
    /writer|story|lore|narrative|novel|character|creative|idea|design|ui|ux|นิยาย|ไอเดีย|ออกแบบ|ตัวละคร/.test(
      combined
    )
  ) {
    return [
      'กำลังแตกไอเดียและปั้นรายละเอียด...',
      'กำลังขัดเกลาอารมณ์และจังหวะการเล่า...',
      'กำลังเชื่อมโยงโทนและเอกลักษณ์งาน...',
    ];
  }

  if (
    /curator|bible|keeper|editor|scribe|จด|บรรณาธิการ/.test(combined)
  ) {
    return [
      'กำลังคัดกรองข้อตกลงและจัดระเบียบความรู้...',
      'กำลังเทียบข้อมูลกับบันทึกเดิม...',
    ];
  }

  // Fallback by workshop phase
  switch (phase) {
    case 'brainstorm':
      return ['กำลังแตกไอเดียใหม่และมุมมองทางเลือก...', 'กำลังต่อยอดข้อเสนอในห้อง...'];
    case 'critique':
      return ['กำลังวิเคราะห์จุดแข็ง-จุดอ่อนอย่างละเอียด...', 'กำลังหาจุดที่ควรอุดช่องโหว่...'];
    case 'blueprint':
      return ['กำลังเรียบเรียงสเปกและขั้นตอนการทำงาน...', 'กำลังวางโครงร่างที่นำไปทำได้จริง...'];
    case 'production':
      return ['กำลังลงมือผลิตชิ้นงานและโค้ดจริง...', 'กำลังตรวจความเรียบร้อยของผลลัพธ์...'];
    default:
      return ['กำลังคิดและเรียบเรียงคำตอบให้ทีม...', 'กำลังวิเคราะห์บริบททั้งหมด...'];
  }
}

export function resolveAgentLiveStatus(params: {
  activeSpeaker: { speaker: string; role?: string; modelUsed?: string } | null;
  members: AgentMember[];
  teamName: string;
  workshopPhase: WorkshopPhase;
  engineMode: EngineMode;
  elapsedSec: number;
  streamingText?: string;
}): AgentLiveStatusInfo {
  const { activeSpeaker, members, teamName, workshopPhase, engineMode, elapsedSec, streamingText = '' } =
    params;

  // Detect live tool / file activity inside stream buffer
  let liveStreamOverride: string | null = null;
  if (streamingText) {
    if (/<file_op\b/i.test(streamingText)) {
      liveStreamOverride = 'กำลังเขียนและเตรียม Patch ลง Workbench...';
    } else if (/<read_range\b|<search_file\b/i.test(streamingText)) {
      liveStreamOverride = 'กำลังเปิดอ่านและค้นหาข้อมูลในไฟล์...';
    } else if (/<bible_upsert\b/i.test(streamingText)) {
      liveStreamOverride = 'กำลังบันทึกข้อตกลงลง Project Bible...';
    } else if (/<decision\b/i.test(streamingText)) {
      liveStreamOverride = 'กำลังจัดทำตัวเลือกโหวตให้ตัดสินใจ...';
    }
  }

  const matchedMember = activeSpeaker
    ? members.find(
        (m) => m.name.toLowerCase() === activeSpeaker.speaker.trim().toLowerCase()
      )
    : members.find((m) => !m.muted) || members[0];

  if (activeSpeaker) {
    const phrases = getRolePhrases(
      activeSpeaker.role || matchedMember?.role || '',
      activeSpeaker.speaker,
      workshopPhase
    );
    const phraseIdx = Math.floor(elapsedSec / 3.2) % phrases.length;
    return {
      speakerLabel: activeSpeaker.speaker,
      roleLabel: activeSpeaker.role || matchedMember?.role,
      verbPhrase: liveStreamOverride || phrases[phraseIdx],
      color: matchedMember?.color || 'sky',
    };
  }

  const teamPhrases =
    engineMode === 'roundtable'
      ? [
          'กำลังจัดคิวประชุม Roundtable ทีละคน...',
          'กำลังแลกเปลี่ยนความเห็นรอบโต๊ะ...',
        ]
      : [
          'กำลังระดมสมองและประสานมุมมองในทีม...',
          'กำลังวิเคราะห์โจทย์และไฟล์ใน Workbench...',
        ];

  const idx = Math.floor(elapsedSec / 3.5) % teamPhrases.length;
  return {
    speakerLabel: teamName,
    verbPhrase: liveStreamOverride || teamPhrases[idx],
    color: matchedMember?.color || 'sky',
  };
}
