"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.computeAiMatches = computeAiMatches;
function computeAiMatches(currentUser, candidateUsers) {
    if (!candidateUsers || candidateUsers.length === 0)
        return [];
    const userRequests = (currentUser.requests || '').toLowerCase();
    const userOffers = (currentUser.offers || '').toLowerCase();
    const userNiche = (currentUser.niche || '').toLowerCase();
    const userViews = (currentUser.political_views || '').toLowerCase();
    return candidateUsers
        .filter(u => u.id !== currentUser.id)
        .map(candidate => {
        let score = 50; // base score
        const reasons = [];
        const cNiche = (candidate.niche || '').toLowerCase();
        const cRequests = (candidate.requests || '').toLowerCase();
        const cOffers = (candidate.offers || '').toLowerCase();
        const cViews = (candidate.political_views || '').toLowerCase();
        // Niche synergy
        if (cNiche && userNiche) {
            if (cNiche === userNiche) {
                score += 15;
                reasons.push('Общая профессиональная ниша');
            }
            else if ((userNiche.includes('it') && cNiche.includes('маркетинг')) ||
                (userNiche.includes('маркетинг') && cNiche.includes('it')) ||
                (userNiche.includes('инвест') && cNiche.includes('бизнес')) ||
                (userNiche.includes('бизнес') && cNiche.includes('it'))) {
                score += 25;
                reasons.push('Синергия ниш (IT + Бизнес/Маркетинг)');
            }
        }
        // Complementary Request <-> Offer
        const wordsInRequests = userRequests.split(/[\s,.;]+/).filter((w) => w.length > 3);
        for (const word of wordsInRequests) {
            if (cOffers.includes(word)) {
                score += 20;
                reasons.push(`Партнер может помочь с: «${word}»`);
                break;
            }
        }
        const wordsInOffers = userOffers.split(/[\s,.;]+/).filter((w) => w.length > 3);
        for (const word of wordsInOffers) {
            if (cRequests.includes(word)) {
                score += 20;
                reasons.push(`Ваш опыт полезен для его запроса: «${word}»`);
                break;
            }
        }
        // Shared life values / worldview
        if (userViews && cViews && (userViews.includes(cViews) || cViews.includes(userViews))) {
            score += 10;
            reasons.push('Схожие жизненные ценности и атмосфера');
        }
        // Carpool synergy
        if (currentUser.has_car && !candidate.has_car && candidate.car_district === currentUser.car_district) {
            score += 15;
            reasons.push(`Совпадение по району выезда: ${currentUser.car_district}`);
        }
        const finalScore = Math.min(score, 99);
        return {
            userId: candidate.id,
            fullName: candidate.full_name,
            niche: candidate.niche || 'Бизнес & Инновации',
            avatarUrl: candidate.avatar_url || '',
            score: finalScore,
            matchReasons: reasons.length > 0 ? reasons : ['Общий интерес к нетворкингу и банным пикникам'],
            isOnline: true, // all active demo residents show online indicator with green glow
        };
    })
        .sort((a, b) => b.score - a.score);
}
