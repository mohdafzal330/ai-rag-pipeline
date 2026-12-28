

export const reciprocalRankFusion = (retrievedChunks, k = 3) => {
    const c = 60;
    const scoreMap = new Map();
    for(const chunks of retrievedChunks){
        let rank = 1;
        for(const {payload} of chunks){
            const key = payload.filePath + '#' + payload.paragraphIndex;

            if(scoreMap.has(key) == false){
                scoreMap.set(key, {payload, score: 0});
            }
            scoreMap.get(key).score += (1 / (c + rank));

            rank++;
        }
    }
    return [...scoreMap.values()]
        .sort((first, second) => second.score - first.score)
        .slice(0, k);
}