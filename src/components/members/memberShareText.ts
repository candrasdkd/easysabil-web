import { DEFAULT_MEMBER_ORDER } from '../../constants/member';
import type { Member } from '../../types/member';

/** Teks daftar jamaah per keluarga untuk dibagikan (format tebal WhatsApp). */
export function buildMemberShareText(members: Member[], selectedLevel: string[]): string {
    const levelTitle = selectedLevel.length > 0 ? ` Jenjang ${selectedLevel.join(', ')}` : '';
    let text = `*Data Jamaah${levelTitle}*\n\n`;

    const groupedData: Record<string, Member[]> = {};
    const sortedForShare = [...members].sort((a, b) =>
        (a.family_name || 'ZZZ').localeCompare(b.family_name || 'ZZZ')
    );

    sortedForShare.forEach((member) => {
        const familyName = member.family_name || 'Tanpa Keluarga';
        if (!groupedData[familyName]) {
            groupedData[familyName] = [];
        }
        groupedData[familyName].push(member);
    });

    Object.keys(groupedData).forEach((family) => {
        text += `*KELUARGA: ${family.toUpperCase()}*\n`;

        const familyMembers = groupedData[family].sort((a, b) => (a.order || DEFAULT_MEMBER_ORDER) - (b.order || DEFAULT_MEMBER_ORDER));

        familyMembers.forEach((m, i) => {
            const name = m.alias || m.name;
            const level = m.level && m.level !== '-' ? m.level : 'Tanpa Jenjang';
            text += `${i + 1}. ${name} (${level})\n`;
        });
        text += '\n';
    });

    return text;
}
