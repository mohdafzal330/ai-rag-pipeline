
export const buildContext = (retrievedChunks) => {
    let context = "";
    retrievedChunks.forEach((chunk) => {
        const { text, source, paragraphIndex } = chunk.payload;
        context += 'File: ' + source + ' - Paragraph Index: ' + paragraphIndex + ' - ' + text + '\n\n';
    });
    return context;
};
